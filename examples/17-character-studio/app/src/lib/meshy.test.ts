import { afterEach, expect, test, vi } from "vitest"

vi.mock("server-only", () => ({}))

const execFile = vi.fn()
vi.mock("node:child_process", () => ({ execFile }))

const {
  MeshyError,
  MissingKeyError,
  createTask,
  getAsset,
  getLibrary,
  getTask,
} = await import("./meshy")

type Done = (error: Error | null, stdout: string) => void

function cliAnswers(envelope: object | Error) {
  execFile.mockImplementation(
    (_file: string, _args: string[], _options: object, done: Done) => {
      if (envelope instanceof Error) done(envelope, "")
      else done(null, JSON.stringify(envelope))
    },
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  execFile.mockReset()
})

test("without a key, every Meshy call asks for one and sends nothing", async () => {
  const fetch = vi.fn()
  vi.stubGlobal("fetch", fetch)
  await expect(
    createTask({ kind: "mesh", prompt: "A knight" }),
  ).rejects.toBeInstanceOf(MissingKeyError)
  await expect(getTask("mesh", "task-1")).rejects.toBeInstanceOf(
    MissingKeyError,
  )
  await expect(getAsset("task-1", "model")).rejects.toBeInstanceOf(
    MissingKeyError,
  )
  await expect(getLibrary()).rejects.toBeInstanceOf(MissingKeyError)
  expect(fetch).not.toHaveBeenCalled()
})

function created(id: string) {
  return Response.json(
    { id, status: "PENDING", progress: 0, output: null },
    { status: 202, headers: { "Retry-After": "5" } },
  )
}

test("a character's first stage asks Meshy for an untextured A-pose mesh", async () => {
  const fetch = vi.fn(async () => created("task-1"))
  vi.stubGlobal("fetch", fetch)
  const id = await createTask(
    { kind: "mesh", prompt: "A knight" },
    { kind: "key", key: "msy_test" },
  )
  expect(id).toBe("task-1")
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe("https://api.meshy.ai/openapi/v2/text-to-3d")
  expect(JSON.parse(String(init.body))).toEqual({
    prompt: "A knight",
    ai_model: "latest",
    pose_mode: "a-pose",
    should_remesh: true,
    target_polycount: 60000,
    should_texture: false,
  })
})

test("the second stage paints the mesh with Retexture and Meshy 7", async () => {
  const fetch = vi.fn(async () => created("task-2"))
  vi.stubGlobal("fetch", fetch)
  const id = await createTask(
    { kind: "texture", meshTaskId: "task-1", prompt: "A knight" },
    { kind: "key", key: "msy_test" },
  )
  expect(id).toBe("task-2")
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe("https://api.meshy.ai/openapi/v2/retexture")
  expect(JSON.parse(String(init.body))).toEqual({
    input_task_id: "task-1",
    texture_model: "meshy-7",
    texture_prompt: "A knight",
    enable_pbr: true,
  })
})

test("every task is read from the tasks route, with its files under output", async () => {
  const fetch = vi.fn(async () =>
    Response.json({
      id: "rig-1",
      type: "rig",
      status: "SUCCEEDED",
      progress: 100,
      task_error: null,
      output: {
        rigged_character_glb_url: "https://assets.meshy.ai/rig.glb",
        rigged_character_fbx_url: "https://assets.meshy.ai/rig.fbx",
        basic_animations: {
          walking_glb_url: "https://assets.meshy.ai/walk.glb",
          running_glb_url: null,
        },
      },
    }),
  )
  vi.stubGlobal("fetch", fetch)
  const task = await getTask("rig", "rig-1", { kind: "key", key: "msy_test" })
  const [url] = fetch.mock.calls[0] as unknown as [string]
  expect(url).toBe("https://api.meshy.ai/openapi/v2/tasks/rig-1")
  expect(task.modelUrl).toBe("/api/meshy/asset/rig/rig-1?file=model")
  expect(task.clips).toEqual([
    {
      id: "basic-walking",
      name: "Walk",
      url: "/api/meshy/asset/rig/rig-1?file=walking",
    },
  ])
})

test("a failed task reports Meshy's task_error message", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({
      id: "t-1",
      status: "FAILED",
      progress: 0,
      output: null,
      task_error: {
        type: "invalid_input",
        code: "model_not_riggable",
        message: "No humanoid character found",
        doc_url: null,
      },
    }),
  )
  const task = await getTask("rig", "t-1", { kind: "key", key: "msy_test" })
  expect(task).toMatchObject({
    status: "FAILED",
    error: "No humanoid character found",
  })
  expect(task.modelUrl).toBeUndefined()
})

test("with the CLI's sign-in, the request goes through meshy api without the key", async () => {
  process.env.MESHY_API_KEY = "msy_env"
  cliAnswers({
    ok: true,
    result: { http_status: 202, body: { id: "t-1", status: "PENDING" } },
  })
  const id = await createTask(
    { kind: "mesh", prompt: "A knight" },
    { kind: "cli" },
  )
  delete process.env.MESHY_API_KEY
  expect(id).toBe("t-1")
  const [file, args, options] = execFile.mock.calls[0] as [
    string,
    string[],
    { env: Record<string, string | undefined> },
  ]
  expect(file).toBe("meshy")
  expect(args.slice(0, 4)).toEqual(["api", "POST", "/text-to-3d", "--v2"])
  expect(JSON.parse(args[5]!)).toMatchObject({ should_texture: false })
  expect(options.env.MESHY_API_KEY).toBeUndefined()
})

test("through the CLI, a task is read from /tasks on v2", async () => {
  cliAnswers({
    ok: true,
    result: {
      http_status: 200,
      body: { id: "t-1", status: "IN_PROGRESS", progress: 40, output: null },
    },
  })
  const task = await getTask("texture", "t-1", { kind: "cli" })
  expect(task).toMatchObject({ status: "IN_PROGRESS", progress: 40 })
  const [, args] = execFile.mock.calls[0] as [string, string[]]
  expect(args.slice(0, 4)).toEqual(["api", "GET", "/tasks/t-1", "--v2"])
})

test("a Meshy error through the CLI keeps its status", async () => {
  cliAnswers({
    ok: false,
    result: null,
    error: { code: "payment", message: "Not enough credits", http_status: 402 },
  })
  const failure = getTask("rig", "t-1", { kind: "cli" })
  await expect(failure).rejects.toBeInstanceOf(MeshyError)
  await expect(failure).rejects.toMatchObject({ status: 402 })
})

test("without the CLI installed, the page is asked for a key", async () => {
  cliAnswers(Object.assign(new Error("spawn meshy ENOENT"), { code: "ENOENT" }))
  await expect(getLibrary({ kind: "cli" })).rejects.toBeInstanceOf(
    MissingKeyError,
  )
})
