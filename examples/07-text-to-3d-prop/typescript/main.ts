// Turn a description into a textured GLB: a text-to-3d mesh, then a retexture task that paints it.

import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { Meshy, MeshyAPIError, type FinishedTask } from "../../../shared/typescript/meshy.js";

const DIRECTORY = import.meta.dirname;
const SAMPLE_PROMPT =
  "A retro toy rocket ship: a rounded silver body with a red nose cone, three red tail fins, " +
  "a round porthole window on the side, standing upright on its fins. Stylized hand-painted game prop.";
const OUTPUT = join(DIRECTORY, "output");

interface RunState {
  version: 2;
  prompt: string;
  mesh_task_id: string | null;
  texture_task_id: string | null;
  creating: "mesh" | "texture" | null;
}

/** Atomically checkpoint only the description and task IDs, never signed URLs or keys. */
async function saveState(path: string, state: RunState): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    const file = await open(temporary, "wx");
    try {
      await file.writeFile(`${JSON.stringify(state, null, 2)}\n`);
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

/** Mark `stage` as being created, then POST; clear the mark if the API refuses the POST, which creates no task. */
async function createStage(path: string, state: RunState, stage: NonNullable<RunState["creating"]>, post: () => Promise<string>): Promise<string> {
  state.creating = stage;
  await saveState(path, state); // if POST is interrupted, do not blindly repeat it
  try {
    return await post();
  } catch (error) {
    if (error instanceof MeshyAPIError && error.refused) {
      state.creating = null;
      await saveState(path, state);
    }
    throw error;
  }
}

async function loadState(path: string, prompt?: string): Promise<RunState> {
  const state = JSON.parse(await readFile(path, "utf8"));
  const keys = ["version", "prompt", "mesh_task_id", "texture_task_id", "creating"].sort();
  if (!state || typeof state !== "object" || Array.isArray(state) || JSON.stringify(Object.keys(state).sort()) !== JSON.stringify(keys) || state.version !== 2) {
    throw new Error("Invalid run.json schema; expected a version 2 checkpoint");
  }
  if (typeof state.prompt !== "string" || !state.prompt.trim()) throw new Error("Invalid prompt in run.json");
  for (const key of ["mesh_task_id", "texture_task_id"]) {
    if (state[key] !== null && (typeof state[key] !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(state[key]))) throw new Error(`Invalid ${key} in run.json`);
  }
  if (state.texture_task_id && !state.mesh_task_id) throw new Error("run.json has a texture task without a mesh task");
  if (![null, "mesh", "texture"].includes(state.creating)) throw new Error("Invalid creating marker in run.json");
  if (prompt !== undefined && prompt !== state.prompt) throw new Error("Prompt differs from run.json; resume with its original prompt");
  if (state.creating !== null) {
    throw new Error(`Creation outcome for ${state.creating} is unknown. Check Meshy task history, recover its task ID in run.json, and set creating to null before resuming. No new task was created by this resume attempt.`);
  }
  return state as RunState;
}

export async function run(prompt?: string, resume = false, output = OUTPUT, client?: Pick<Meshy, "create" | "wait" | "download">): Promise<void> {
  if (prompt !== undefined && !prompt.trim()) throw new Error("Description cannot be empty");
  if (prompt !== undefined && prompt.length > 800) throw new Error("Description must be 800 characters or fewer");
  const checkpoint = join(output, "run.json");
  let state: RunState;
  if (resume) {
    state = await loadState(checkpoint, prompt); // validate before opening a client
  } else {
    try {
      await stat(checkpoint);
      throw new Error("output/run.json already exists. Use --resume, or archive/remove output to start a new paid run.");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    state = { version: 2, prompt: prompt ?? SAMPLE_PROMPT, mesh_task_id: null, texture_task_id: null, creating: null };
  }
  client ??= new Meshy(); // reads MESHY_API_KEY from .env

  let meshId = state.mesh_task_id;
  if (meshId === null) {
    meshId = await createStage(checkpoint, state, "mesh", () => client.create("text-to-3d", {
      prompt: state.prompt,
      should_texture: false,
      should_remesh: false,
      target_formats: ["glb"],
    }));
    state.mesh_task_id = meshId;
    state.creating = null;
    await saveState(checkpoint, state);
  }
  let mesh: FinishedTask | undefined;
  let textureId = state.texture_task_id;
  if (textureId === null) {
    mesh = await client.wait(meshId, "mesh");
    await client.download(mesh.output.thumbnail_url, join(output, "mesh-thumbnail.png"));
    textureId = await createStage(checkpoint, state, "texture", () => client.create("retexture", {
      input_task_id: meshId,
      texture_model: "meshy-7",
      texture_prompt: state.prompt,
      enable_pbr: true,
      target_formats: ["glb"],
    }));
    state.texture_task_id = textureId;
    state.creating = null;
    await saveState(checkpoint, state);
  }
  const task = await client.wait(textureId, "texture");
  await client.download(task.output.model_urls.glb, join(output, "textured-prop.glb"));
  await client.download(task.output.thumbnail_url, join(output, "textured-prop-thumbnail.png"));
  const credits = mesh !== undefined
    ? `${mesh.consumed_credits + task.consumed_credits} credits total`
    : `${task.consumed_credits} texture credits; mesh stage excluded`;
  console.log(`Done: ${join(output, "textured-prop.glb")}  (${credits})`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const unknownFlag = args.find((arg) => arg.startsWith("--") && arg !== "--resume");
  if (unknownFlag) throw new Error(`Unknown option: ${unknownFlag}`);
  const positional = args.filter((arg) => arg !== "--resume");
  if (positional.length > 1) throw new Error('Usage: npm start -- [--resume] ["description"]');
  await run(positional[0], args.includes("--resume"));
}
