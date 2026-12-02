// Offline reliability checks. Every HTTP request is intercepted.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Meshy, MeshyAPIError, MeshyTaskError, MeshyTimeoutError, retryAfterMs, type FinishedTask } from "../shared/typescript/meshy.js";
import { run } from "../examples/03-text-to-hero-prop/typescript/main.js";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const blockNetwork: typeof fetch = async () => { throw new Error("Unexpected HTTP request in offline test"); };
globalThis.fetch = blockNetwork;
afterEach(() => { globalThis.fetch = blockNetwork; });

function task(id: string): FinishedTask {
  return { id, type: id === "concept-id" ? "text-to-image" : "image-to-3d", status: "SUCCEEDED", progress: 100,
    consumed_credits: id === "concept-id" ? 9 : 35, task_error: null,
    output: { image_urls: ["https://example.invalid/concept?signature=private"],
      model_urls: { glb: "https://example.invalid/model" }, thumbnail_url: "https://example.invalid/preview" } };
}

function fakeClient() {
  const created: { endpoint: string; payload: Record<string, unknown> }[] = [];
  const waited: string[] = [];
  const downloaded: string[] = [];
  return {
    created, waited, downloaded,
    async create(endpoint: string, payload: Record<string, unknown>) {
      created.push({ endpoint, payload });
      return endpoint === "text-to-image" ? "concept-id" : "model-id";
    },
    async wait(id: string) { waited.push(id); return task(id); },
    async download(url: string, dest: string) { downloaded.push(dest); return dest; },
  };
}

async function directory(fn: (path: string) => Promise<void>) {
  const path = await mkdtemp(join(tmpdir(), "meshy-test-"));
  try { await fn(path); } finally { await rm(path, { recursive: true, force: true }); }
}

async function checkpoint(path: string, changes: Record<string, unknown> = {}) {
  await writeFile(join(path, "run.json"), JSON.stringify({ version: 1, prompt: "A chest", concept_task_id: "concept-id", model_task_id: "model-id", creating: null, ...changes }));
}

test("resume both stages downloads without creating either task", async () => directory(async (output) => {
  await checkpoint(output);
  const client = fakeClient();
  await run(undefined, true, output, client);
  assert.deepEqual(client.created, []);
  assert.deepEqual(client.waited, ["model-id"]);
  assert.equal(client.downloaded.length, 2);
}));

test("resume model does not depend on an expired concept", async (context) => directory(async (output) => {
  await checkpoint(output);
  const client = fakeClient();
  const wait = client.wait;
  client.wait = async (id) => {
    if (id === "concept-id") throw new MeshyAPIError(404, "expired concept");
    return wait(id);
  };
  const logs = context.mock.method(console, "log", () => {});
  await run(undefined, true, output, client);
  assert.deepEqual(client.waited, ["model-id"]);
  assert.deepEqual(client.created, []);
  assert.match(String(logs.mock.calls[0].arguments[0]), /35 model credits; concept stage excluded/);
}));

test("resume concept creates only the missing model", async () => directory(async (output) => {
  await checkpoint(output, { model_task_id: null });
  const client = fakeClient();
  await run(undefined, true, output, client);
  assert.deepEqual(client.created, [{ endpoint: "image-to-3d", payload: {
    ai_model: "meshy-7.1", input_task_id: "concept-id", geometry_resolution: "4k", should_texture: true,
    texture_model: "meshy-7", enable_pbr: true, texture_resolution: "4k", target_formats: ["glb"],
  } }]);
  assert.equal(JSON.parse(await readFile(join(output, "run.json"), "utf8")).model_task_id, "model-id");
}));

test("interruption after creation keeps the concept ID", async () => directory(async (output) => {
  const client = fakeClient();
  client.wait = async () => { throw new Error("interrupted"); };
  await assert.rejects(run("A chest", false, output, client), /interrupted/);
  const state = JSON.parse(await readFile(join(output, "run.json"), "utf8"));
  assert.equal(state.concept_task_id, "concept-id");
  assert.equal(state.creating, null);
}));

test("new run checkpoints both IDs without signed URLs", async () => directory(async (output) => {
  const client = fakeClient();
  await run("A chest", false, output, client);
  const state = await readFile(join(output, "run.json"), "utf8");
  assert.equal(JSON.parse(state).model_task_id, "model-id");
  assert.doesNotMatch(state, /https|signature/);
  assert.deepEqual(await readdir(output), ["run.json"]);
}));

test("interruption after model creation resumes without new tasks", async () => directory(async (output) => {
  const client = fakeClient();
  const wait = client.wait;
  client.wait = async (id) => {
    if (id === "model-id") throw new Error("interrupted");
    return wait(id);
  };
  await assert.rejects(run("A chest", false, output, client), /interrupted/);
  assert.equal(JSON.parse(await readFile(join(output, "run.json"), "utf8")).model_task_id, "model-id");
  client.wait = wait;
  await run(undefined, true, output, client);
  assert.equal(client.created.length, 2);
}));

test("an unknown POST outcome cannot create a duplicate on resume", async () => directory(async (output) => {
  let calls = 0;
  const client = fakeClient();
  client.create = async () => { calls++; throw new TypeError("lost response"); };
  await assert.rejects(run("A chest", false, output, client), /lost response/);
  await assert.rejects(run(undefined, true, output, client), /outcome.*unknown/);
  assert.equal(calls, 1);
}));

test("a refused POST clears the creating marker so resume creates that stage", async (context) => directory(async (output) => {
  context.mock.method(console, "log", () => {});
  const client = fakeClient();
  const create = client.create;
  client.create = async (endpoint: string, payload: Record<string, unknown>) => {
    if (endpoint === "image-to-3d") throw new MeshyAPIError(402, "Insufficient credits");
    return create(endpoint, payload);
  };
  await assert.rejects(run("A chest", false, output, client), MeshyAPIError);
  const state = JSON.parse(await readFile(join(output, "run.json"), "utf8"));
  assert.deepEqual([state.concept_task_id, state.model_task_id, state.creating], ["concept-id", null, null]);
  client.create = create;
  await run(undefined, true, output, client);
  assert.deepEqual(client.created.map((call) => call.endpoint), ["text-to-image", "image-to-3d"]);
}));

test("a server error keeps the creating marker", async () => directory(async (output) => {
  const client = fakeClient();
  client.create = async () => { throw new MeshyAPIError(500, "Internal error"); };
  await assert.rejects(run("A chest", false, output, client), MeshyAPIError);
  await assert.rejects(run(undefined, true, output, client), /outcome.*unknown/);
}));

test("only a 4xx other than 408 counts as a refused request", () => {
  for (const status of [400, 401, 402, 403, 404, 422, 429]) assert.equal(new MeshyAPIError(status, "").refused, true, String(status));
  for (const status of [408, 500, 502, 503]) assert.equal(new MeshyAPIError(status, "").refused, false, String(status));
});

test("invalid checkpoint, changed prompt and accidental new run fail before opening a client", async () => directory(async (output) => {
  const badStates = [ { version: true }, { prompt: "" }, { concept_task_id: 3 }, { concept_task_id: null },
    { model_task_id: "bad/id" }, { creating: "anything" }, { creating: "model" }, { extra: "secret" } ];
  for (const state of badStates) {
    await checkpoint(output, state);
    await assert.rejects(run(undefined, true, output), /run.json|outcome/);
  }
  await checkpoint(output);
  await assert.rejects(run("Another prompt", true, output), /differs/);
  await assert.rejects(run(undefined, false, output), /already exists/);
}));

test("every endpoint is under v2", () => {
  for (const endpoint of ["text-to-3d", "image-to-3d", "multi-image-to-3d", "text-to-image", "rigging", "retexture", "remesh", "print/analyze"]) {
    assert.equal(Meshy.url(endpoint), `https://api.meshy.ai/openapi/v2/${endpoint}`);
  }
});

test("credits sum, and a null charge reads unknown", () => {
  assert.equal(Meshy.credits({ consumed_credits: 30 }, { consumed_credits: 5 }), "35");
  assert.equal(Meshy.credits({ consumed_credits: 0 }), "0");
  assert.equal(Meshy.credits({ consumed_credits: 30 }, { consumed_credits: null }), "unknown");
});

test("create returns the task id and get reads the tasks route", async (context) => {
  context.mock.method(console, "log", () => {});
  const urls: string[] = [];
  const replies = [
    new Response(JSON.stringify({ id: "task-id", type: "image-to-3d", status: "PENDING", output: null }), { status: 202, headers: { "Retry-After": "5" } }),
    new Response(JSON.stringify(task("task-id")), { status: 200 }),
  ];
  globalThis.fetch = (async (url: string | URL | Request) => { urls.push(String(url)); return replies.shift()!; }) as typeof fetch;
  const client = new Meshy("offline-test", "/nonexistent/.env");
  assert.equal(await client.create("image-to-3d", { image_url: "x" }), "task-id");
  assert.equal((await client.get("task-id")).output?.model_urls.glb, "https://example.invalid/model");
  assert.deepEqual(urls, ["https://api.meshy.ai/openapi/v2/image-to-3d", "https://api.meshy.ai/openapi/v2/tasks/task-id"]);
});

test("transient polling error retries then returns success", async () => {
  const client = new Meshy("offline-test", "/nonexistent/.env");
  let calls = 0;
  client.get = async () => { if (++calls === 1) throw new MeshyAPIError(503, "busy"); return task("x"); };
  assert.equal((await client.wait("x")).status, "SUCCEEDED");
  assert.equal(calls, 2);
});

test("terminal, auth and timeout errors stop polling", async () => {
  const client = new Meshy("offline-test", "/nonexistent/.env");
  for (const status of ["FAILED", "CANCELED"] as const) {
    let calls = 0;
    client.get = async () => { calls++; return { ...task("x"), status, output: null,
      task_error: { type: "invalid_input", code: "invalid_input", message: "bad input", doc_url: null } }; };
    await assert.rejects(client.wait("x"), (error) => error instanceof MeshyTaskError && /bad input/.test(error.message));
    assert.equal(calls, 1);
  }
  let calls = 0;
  client.get = async () => { calls++; throw new MeshyAPIError(401, "unauthorized"); };
  await assert.rejects(client.wait("x"), MeshyAPIError);
  assert.equal(calls, 1);
  client.get = async () => ({ ...task("x"), status: "PENDING", output: null });
  await assert.rejects(client.wait("x", "", 0), MeshyTimeoutError);
});

test("paid POST network error is never automatically retried", async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new TypeError("lost response"); };
  await assert.rejects(new Meshy("offline-test", "/nonexistent/.env").create("image-to-3d", {}), /lost response/);
  assert.equal(calls, 1);
});

test("download streams without auth and preserves previous file on stream failure", async () => directory(async (output) => {
  const dest = join(output, "model.glb");
  await writeFile(dest, "previous");
  let pulls = 0;
  globalThis.fetch = async (_url, init) => {
    assert.equal(init?.headers, undefined);
    return new Response(new ReadableStream({ pull(controller) {
      if (++pulls === 1) controller.enqueue(new TextEncoder().encode("partial"));
      else controller.error(new Error("broken stream"));
    } }));
  };
  const client = new Meshy("offline-test", "/nonexistent/.env");
  await assert.rejects(client.download("https://example.invalid/signed", dest), /broken stream/);
  assert.equal(await readFile(dest, "utf8"), "previous");
  assert.deepEqual(await readdir(output), ["model.glb"]);
  globalThis.fetch = async () => new Response("complete");
  await client.download("https://example.invalid/signed", dest);
  assert.equal(await readFile(dest, "utf8"), "complete");
}));

test("download outlasts the idle timeout while data keeps arriving", async () => directory(async (output) => {
  const dest = join(output, "model.glb");
  let sent = 0;
  globalThis.fetch = async () => new Response(new ReadableStream({ async pull(controller) {
    await sleep(40);
    if (++sent <= 5) controller.enqueue(new TextEncoder().encode(`chunk${sent}`));
    else controller.close();
  } }));
  await new Meshy("offline-test", "/nonexistent/.env").download("https://example.invalid/signed", dest, 100);
  assert.equal(await readFile(dest, "utf8"), "chunk1chunk2chunk3chunk4chunk5");
}));

test("download that stalls past the idle timeout fails and keeps the previous file", async () => directory(async (output) => {
  const dest = join(output, "model.glb");
  await writeFile(dest, "previous");
  let pulls = 0;
  globalThis.fetch = async () => new Response(new ReadableStream({ pull(controller) {
    if (++pulls === 1) controller.enqueue(new TextEncoder().encode("partial"));
    else return new Promise(() => {});
  } }));
  await assert.rejects(new Meshy("offline-test", "/nonexistent/.env").download("https://example.invalid/signed", dest, 50), /no data for 0.05 s/);
  assert.equal(await readFile(dest, "utf8"), "previous");
  assert.deepEqual(await readdir(output), ["model.glb"]);
}));

test("a .webp input becomes a webp data URI", async () => directory(async (output) => {
  const image = join(output, "photo.WEBP");
  await writeFile(image, "RIFF....WEBP");
  assert.match(await Meshy.dataUri(image), /^data:image\/webp;base64,/);
}));

test("invalid CLI inputs fail before a client can be opened", async () => directory(async (cwd) => {
  const cases: [string, string[]][] = [
    ...["NaN", "Infinity", "2.5", "99", "15001"].map((value): [string, string[]] => ["02-image-to-low-poly-prop", ["missing.png", value]]),
    ["02-image-to-low-poly-prop", ["missing.png"]], ["02-image-to-low-poly-prop", ["wrong.gif"]],
    ["04-photos-to-product-model", Array(5).fill("one.png")],
  ];
  for (const [recipe, args] of cases) {
    const result = spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), join(ROOT, "examples", recipe, "typescript/main.ts"), ...args], {
      cwd, env: { ...process.env, MESHY_API_KEY: "" }, encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Face count|PNG or JPEG paths|PNG, JPEG or WebP|ENOENT/);
    assert.doesNotMatch(result.stderr, /MESHY_API_KEY is not set/);
  }
}));

test("create and polling follow Retry-After, and wait defaults to an hour", async () => {
  const client = new Meshy("offline-test", "/nonexistent/.env");
  const replies = [
    new Response("busy", { status: 429, headers: { "Retry-After": "0" } }),
    new Response(JSON.stringify({ id: "task-id", status: "PENDING", output: null }), { status: 202 }),
    new Response(JSON.stringify({ ...task("x"), status: "IN_PROGRESS", output: null }), { status: 200, headers: { "Retry-After": "0" } }),
    new Response(JSON.stringify(task("x")), { status: 200 }),
  ];
  globalThis.fetch = (async () => replies.shift()!) as typeof fetch;
  const started = Date.now();
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(await client.create("image-to-3d", {}), "task-id"); // without the header this retry would wait 1 s
    assert.equal((await client.wait("x")).status, "SUCCEEDED"); // and this poll 5 s
  } finally {
    console.log = log;
  }
  assert.ok(Date.now() - started < 900, `took ${Date.now() - started} ms`);
  assert.equal(retryAfterMs(new Response(null, { headers: { "Retry-After": "3" } }), 5000), 3000);
  assert.equal(retryAfterMs(new Response(null), 5000), 5000);
  assert.equal(retryAfterMs(new Response(null, { headers: { "Retry-After": "Wed, 21 Oct 2026 07:28:00 GMT" } }), 5000), 5000);
  // Still in progress at 30 minutes (the old default) but timed out at 60.
  const now = Date.now;
  const clock = [0, 1_800_001, 3_600_001];
  Date.now = () => clock.shift() ?? 3_600_001;
  (client as unknown as { pollMs: number }).pollMs = 0;
  client.get = async () => ({ ...task("x"), status: "IN_PROGRESS" as const, output: null });
  console.log = () => {};
  try {
    await assert.rejects(client.wait("x"), /after 3600 s/);
  } finally {
    Date.now = now;
    console.log = log;
  }
});
