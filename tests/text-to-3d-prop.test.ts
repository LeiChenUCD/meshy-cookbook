// Offline lifecycle tests for cookbook 07. No test creates a Meshy task.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, test } from "node:test";
import { MeshyAPIError, type FinishedTask } from "../shared/typescript/meshy.js";
import { run } from "../examples/07-text-to-3d-prop/typescript/main.js";

const blockNetwork: typeof fetch = async () => { throw new Error("Unexpected HTTP request in offline test"); };
globalThis.fetch = blockNetwork;
afterEach(() => { globalThis.fetch = blockNetwork; });

const SAMPLE_PROMPT =
  "A retro toy rocket ship: a rounded silver body with a red nose cone, three red tail fins, " +
  "a round porthole window on the side, standing upright on its fins. Stylized hand-painted game prop.";
const MESH_PAYLOAD = { prompt: SAMPLE_PROMPT, should_texture: false, should_remesh: false, target_formats: ["glb"] };
const TEXTURE_PAYLOAD = { input_task_id: "mesh-id", texture_model: "meshy-7", texture_prompt: SAMPLE_PROMPT, enable_pbr: true, target_formats: ["glb"] };

function task(id: string): FinishedTask {
  return { id, type: id === "texture-id" ? "retexture" : "text-to-3d", status: "SUCCEEDED", progress: 100,
    consumed_credits: id === "texture-id" ? 10 : 20, task_error: null,
    output: { image_urls: [], model_urls: { glb: "https://example.invalid/model.glb?signature=private" }, thumbnail_url: "https://example.invalid/preview" } };
}

function fakeClient() {
  const created: { endpoint: string; payload: Record<string, unknown> }[] = [];
  const waited: string[] = [];
  const downloaded: string[] = [];
  return {
    created, waited, downloaded,
    async create(endpoint: string, payload: Record<string, unknown>) {
      created.push({ endpoint, payload });
      return endpoint === "retexture" ? "texture-id" : "mesh-id";
    },
    async wait(id: string, _label?: string) { waited.push(id); return task(id); },
    async download(_url: string, dest: string) { downloaded.push(basename(dest)); return dest; },
  };
}

async function directory(fn: (path: string) => Promise<void>) {
  const path = await mkdtemp(join(tmpdir(), "meshy-test-"));
  try { await fn(path); } finally { await rm(path, { recursive: true, force: true }); }
}

async function checkpoint(path: string, changes: Record<string, unknown> = {}) {
  await writeFile(join(path, "run.json"), JSON.stringify({ version: 2, prompt: SAMPLE_PROMPT, mesh_task_id: "mesh-id", texture_task_id: "texture-id", creating: null, ...changes }));
}

test("new run sends both payloads in order and checkpoints IDs only", async (context) => directory(async (output) => {
  const client = fakeClient();
  const logs = context.mock.method(console, "log", () => {});
  await run(undefined, false, output, client);
  assert.deepEqual(client.created, [{ endpoint: "text-to-3d", payload: MESH_PAYLOAD }, { endpoint: "retexture", payload: TEXTURE_PAYLOAD }]);
  assert.deepEqual(client.downloaded, ["mesh-thumbnail.png", "textured-prop.glb", "textured-prop-thumbnail.png"]);
  assert.match(String(logs.mock.calls[0].arguments[0]), /30 credits total/);
  const state = await readFile(join(output, "run.json"), "utf8");
  assert.equal(JSON.parse(state).texture_task_id, "texture-id");
  assert.doesNotMatch(state, /https|signature/);
}));

test("a custom description reaches the payload and the checkpoint", async (context) => directory(async (output) => {
  const client = fakeClient();
  context.mock.method(console, "log", () => {});
  await run("A ceramic teapot", false, output, client);
  assert.equal(client.created[0].payload.prompt, "A ceramic teapot");
  assert.equal(client.created[1].payload.texture_prompt, "A ceramic teapot");
  assert.equal(JSON.parse(await readFile(join(output, "run.json"), "utf8")).prompt, "A ceramic teapot");
}));

test("resume both stages never creates", async (context) => directory(async (output) => {
  await checkpoint(output);
  const client = fakeClient();
  const logs = context.mock.method(console, "log", () => {});
  await run(undefined, true, output, client);
  assert.deepEqual(client.created, []);
  assert.deepEqual(client.waited, ["texture-id"]);
  assert.match(String(logs.mock.calls[0].arguments[0]), /10 texture credits; mesh stage excluded/);
}));

test("resume mesh creates only the texture task", async () => directory(async (output) => {
  await checkpoint(output, { texture_task_id: null });
  const client = fakeClient();
  await run(undefined, true, output, client);
  assert.deepEqual(client.created, [{ endpoint: "retexture", payload: TEXTURE_PAYLOAD }]);
}));

test("an unknown POST outcome cannot create a duplicate on resume", async () => directory(async (output) => {
  let calls = 0;
  const client = fakeClient();
  client.create = async () => { calls++; throw new TypeError("lost response"); };
  await assert.rejects(run(undefined, false, output, client), /lost response/);
  await assert.rejects(run(undefined, true, output, client), /outcome.*unknown/);
  assert.equal(calls, 1);
}));

test("a refused POST clears the creating marker so resume creates that stage", async (context) => directory(async (output) => {
  context.mock.method(console, "log", () => {});
  const client = fakeClient();
  const create = client.create;
  client.create = async (endpoint: string, payload: Record<string, unknown>) => {
    if (endpoint === "retexture") throw new MeshyAPIError(402, "Insufficient credits");
    return create(endpoint, payload);
  };
  await assert.rejects(run(undefined, false, output, client), MeshyAPIError);
  const state = JSON.parse(await readFile(join(output, "run.json"), "utf8"));
  assert.deepEqual([state.mesh_task_id, state.texture_task_id, state.creating], ["mesh-id", null, null]);
  client.create = create;
  await run(undefined, true, output, client);
  assert.deepEqual(client.created.map((call) => call.endpoint), ["text-to-3d", "retexture"]);
}));

test("a server error keeps the creating marker", async () => directory(async (output) => {
  const client = fakeClient();
  client.create = async () => { throw new MeshyAPIError(500, "Internal error"); };
  await assert.rejects(run(undefined, false, output, client), MeshyAPIError);
  await assert.rejects(run(undefined, true, output, client), /outcome.*unknown/);
}));

test("invalid checkpoint, changed description, bad input and accidental new run fail before opening a client", async () => directory(async (output) => {
  await assert.rejects(run("  ", false, output), /empty/);
  await assert.rejects(run("x".repeat(801), false, output), /800 characters/);
  const badStates = [ { version: true }, { version: 1 }, { prompt: " " }, { mesh_task_id: null }, { texture_task_id: "bad/id" },
    { creating: "anything" }, { creating: "texture" }, { extra: "secret" } ];
  for (const state of badStates) {
    await checkpoint(output, state);
    await assert.rejects(run(undefined, true, output), /run.json|outcome/);
  }
  await checkpoint(output);
  await assert.rejects(run("other description", true, output), /Prompt differs/);
  await assert.rejects(run(undefined, false, output), /already exists/);
}));
