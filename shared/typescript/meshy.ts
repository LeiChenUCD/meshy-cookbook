// Minimal Meshy API client: create a task, poll it, download the result.
// Copy this file into your own project. Node 22+, native fetch, no dependencies.

import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, extname } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { setTimeout as sleep } from "node:timers/promises";

const BASE_URL = "https://api.meshy.ai/openapi/v2";
const POLL_MS = 5_000;

/** Milliseconds from Meshy's Retry-After header, or `fallbackMs` when it is missing (docs.meshy.ai/en/api/v2/rate-limits). */
export function retryAfterMs(res: Response, fallbackMs: number): number {
  const header = res.headers.get("retry-after");
  const seconds = header === null ? Number.NaN : Number(header);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : fallbackMs;
}
const DOWNLOAD_IDLE_MS = 120_000;
const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/** `output` of a rigging task: the rigged files and the free walking and running clips. */
export interface RiggingOutput {
  rigged_character_glb_url: string;
  rigged_character_fbx_url: string;
  basic_animations: { walking_glb_url: string; running_glb_url: string };
}

/** `output` of an animation task: one file with one clip per requested action. */
export interface AnimationOutput {
  animation_glb_url: string;
  animation_fbx_url: string;
}

/** `printability` in the `output` of an analyze-printability task: what a slicer checks before printing. */
export interface Printability {
  status: string;
  issue_count: number;
  error_count: number;
  warning_count: number;
  metrics: { is_watertight: boolean; volume: number; non_manifold_edges: number; degenerate_faces: number; holes: number };
  intended_print: { printer_type: string; height_mm: number | null; longest_side_mm: number; wall_thickness_mm: number; dimensions_mm: number[] | null }; // an FDM print 150 mm tall unless the request named one
  thin_walls: { thin_area_ratio: number | null; has_thin_walls: boolean | null; status: "healthy" | "error" | "unknown" }; // null where Meshy couldn't measure the walls
}

/**
 * The `output` fields the cookbook reads. Not a full API typing: the 3D fields are typed as required, and a rigging
 * or animation task's output is read as `rig.output as RiggingOutput` or `animation.output as AnimationOutput`.
 */
export interface TaskOutput extends Partial<RiggingOutput>, Partial<AnimationOutput> {
  model_urls: { glb: string; fbx?: string; usdz?: string; [format: string]: string | undefined }; // 3D tasks
  thumbnail_url: string; // 3D tasks
  thumbnail_urls?: Record<"front" | "right" | "back" | "left", string> | null; // 3D tasks; null unless multi_view_thumbnails was requested
  texture_urls?: { base_color: string; metallic: string | null; roughness: string | null; normal: string | null }[]; // textured 3D tasks; the PBR maps when enable_pbr was requested
  image_urls: string[]; // text-to-image and image-to-image tasks
  part_count?: number | null; // print-split tasks
  printability?: Printability; // print-analyze tasks
}

/** A v2 task object, the same shape for every endpoint. `output` holds the results and is null until SUCCEEDED. */
export interface Task {
  id: string;
  type: string;
  status: "PENDING" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED" | "CANCELED";
  progress: number;
  consumed_credits: number | null; // null when Meshy couldn't read the charge; get the task again
  task_error: { type: string; code: string | null; message: string; doc_url: string | null } | null;
  output: TaskOutput | null;
}

/** A task that SUCCEEDED, so its `output` is set. */
export type FinishedTask = Task & { output: TaskOutput };

/** Non-2xx response from the Meshy API. Carries `status` and `body`. */
export class MeshyAPIError extends Error {
  constructor(public status: number, public body: string) {
    super(`Meshy API returned ${status}: ${body}`);
    this.name = "MeshyAPIError";
  }

  /** A 4xx other than 408: Meshy rejected the request, so a POST created no task and charged nothing. */
  get refused(): boolean {
    return this.status >= 400 && this.status < 500 && this.status !== 408;
  }
}

/** Task ended FAILED or CANCELED. Carries the task and `task_error.message`. */
export class MeshyTaskError extends Error {
  constructor(public task: Task) {
    super(`Task ${task.id} ${task.status}: ${task.task_error?.message || task.status}`);
    this.name = "MeshyTaskError";
  }
}

/** Task still PENDING or IN_PROGRESS when `wait` hit its timeout. Carries the task. */
export class MeshyTimeoutError extends Error {
  constructor(public task: Task, timeoutMs: number) {
    super(`Task ${task.id} still ${task.status} after ${timeoutMs / 1000} s`);
    this.name = "MeshyTimeoutError";
  }
}

/** Thin client over POST /openapi/v2/<endpoint>, GET /openapi/v2/tasks/:id, and result downloads. */
export class Meshy {
  private readonly headers: Record<string, string>;
  private pollMs = POLL_MS; // updated from Retry-After on each poll

  /** Use `apiKey`, or MESHY_API_KEY from the environment or ./.env. */
  constructor(apiKey?: string, envFile = ".env") {
    try {
      process.loadEnvFile(envFile);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      // No .env file here; rely on the environment.
    }
    const key = apiKey ?? process.env.MESHY_API_KEY;
    if (!key) throw new Error("MESHY_API_KEY is not set. Copy .env.example to .env and paste your key.");
    this.headers = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  }

  /** The credits the tasks consumed, summed, or "unknown" when a task's `consumed_credits` is null. */
  static credits(...tasks: Pick<Task, "consumed_credits">[]): string {
    let total = 0;
    for (const task of tasks) {
      if (task.consumed_credits === null) return "unknown";
      total += task.consumed_credits;
    }
    return String(total);
  }

  /** The endpoint's URL under /openapi/v2, such as `image-to-3d` or `print/analyze`. */
  static url(endpoint: string): string {
    return `${BASE_URL}/${endpoint}`;
  }

  /** POST `payload` to /openapi/v2/<endpoint>; print and return the new task's `id`. Retries 429 three times, waiting as long as Retry-After asks. */
  async create(endpoint: string, payload: Record<string, unknown>): Promise<string> {
    // A slow answer still creates a paid task, so wait long before giving up.
    const post = () =>
      fetch(Meshy.url(endpoint), { method: "POST", headers: this.headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(180_000) });
    let res = await post();
    for (let attempt = 0; attempt < 3 && res.status === 429; attempt++) {
      await sleep(retryAfterMs(res, 1000 * 2 ** attempt));
      res = await post();
    }
    if (!res.ok) throw new MeshyAPIError(res.status, await res.text());
    const taskId = ((await res.json()) as Task).id;
    console.log(`Created ${endpoint} task ${taskId}`);
    return taskId;
  }

  /** GET /openapi/v2/tasks/<taskId> and return the task object. Its results are under `output`. */
  async get(taskId: string): Promise<Task> {
    const res = await fetch(`${BASE_URL}/tasks/${taskId}`, { headers: this.headers, signal: AbortSignal.timeout(60_000) });
    this.pollMs = retryAfterMs(res, POLL_MS);
    if (!res.ok) throw new MeshyAPIError(res.status, await res.text());
    return (await res.json()) as Task;
  }

  /**
   * Poll the task at Meshy's Retry-After interval (5 s without one), printing progress (prefixed by `label`), until SUCCEEDED.
   * Returns the task; its results, such as `output.model_urls.glb`, are under `output`.
   * The 60-minute default follows Meshy's advice to wait at least that long before giving up on a task.
   * A network error, 429, or 5xx while polling is retried three times, so a blip
   * mid-generation does not lose the task. Throws on FAILED/CANCELED/timeout.
   */
  async wait(taskId: string, label = "", timeoutMs = 3_600_000): Promise<FinishedTask> {
    const deadline = Date.now() + timeoutMs;
    const prefix = label ? `${label} ` : "";
    let last = "";
    let failures = 0;
    for (;;) {
      let task: Task;
      try {
        task = await this.get(taskId);
        failures = 0;
      } catch (error) {
        const transient = !(error instanceof MeshyAPIError) || error.status === 429 || error.status >= 500;
        if (!transient || ++failures > 3) throw error;
        console.log(`  ${prefix}poll failed, retrying (${(error as Error).name})`);
        await sleep(error instanceof MeshyAPIError ? this.pollMs : POLL_MS);
        continue;
      }
      const state = `  ${prefix}${task.status.padEnd(11)} ${String(task.progress).padStart(3)}%`;
      if (state !== last) {
        console.log(state);
        last = state;
      }
      if (task.status === "SUCCEEDED") return task as FinishedTask;
      if (task.status === "FAILED" || task.status === "CANCELED") throw new MeshyTaskError(task);
      if (Date.now() >= deadline) throw new MeshyTimeoutError(task, timeoutMs);
      await sleep(this.pollMs);
    }
  }

  /**
   * Stream to a temporary file, then replace `dest` only after success.
   * Gives up after `idleMs` without data, like Python's read timeout, so a large
   * file on a slow link may take longer than that in total.
   */
  async download(url: string, dest: string, idleMs = DOWNLOAD_IDLE_MS): Promise<string> {
    const idle = new AbortController();
    const timer = setTimeout(() => idle.abort(new Error(`Download received no data for ${idleMs / 1000} s`)), idleMs);
    try {
      const res = await fetch(url, { signal: idle.signal }); // signed URL: no auth header
      timer.refresh();
      if (!res.ok) throw new MeshyAPIError(res.status, await res.text());
      await mkdir(dirname(dest), { recursive: true });
      if (!res.body) throw new Error("Download response has no body");
      const temporary = `${dest}.${randomUUID()}.tmp`;
      try {
        await pipeline(
          Readable.fromWeb(res.body as ReadableStream<Uint8Array>),
          async function* (chunks: AsyncIterable<Uint8Array>) {
            for await (const chunk of chunks) {
              timer.refresh();
              yield chunk;
            }
          },
          createWriteStream(temporary, { flags: "wx" }),
          { signal: idle.signal },
        );
        await rename(temporary, dest);
      } finally {
        await rm(temporary, { force: true });
      }
    } catch (error) {
      throw idle.signal.aborted ? idle.signal.reason : error; // say why, not just "aborted"
    } finally {
      clearTimeout(timer);
    }
    return dest;
  }

  /** Encode a local .png/.jpg/.webp as a base64 data URI for `image_url` fields. */
  static async dataUri(path: string): Promise<string> {
    const mime = MIME[extname(path).toLowerCase()];
    if (!mime) throw new Error(`Input must be a PNG, JPEG or WebP file: ${path}`);
    if (!(await stat(path)).isFile()) throw new Error(`Input is not a file: ${path}`);
    return `data:${mime};base64,${(await readFile(path)).toString("base64")}`;
  }
}
