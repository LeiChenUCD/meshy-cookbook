import { beforeEach, expect, test } from "vitest"
import { migrateStudio, persistStudio, useStudio } from "./store"

beforeEach(() => {
  localStorage.clear()
  useStudio.setState({
    characters: [],
    activeId: null,
    pendingMotion: undefined,
  })
})

test("persist keeps in-progress task ids so a reload can resume", () => {
  useStudio.getState().upsert("a", {
    prompt: "A robot",
    stage: "texture",
    progress: 40,
    textured: true,
    clips: [],
    meshTaskId: "mesh-1",
    task: { kind: "texture", id: "tex-1" },
  })
  const stored = persistStudio(useStudio.getState())
  expect(stored.characters[0]).toMatchObject({
    stage: "texture",
    meshTaskId: "mesh-1",
    task: { kind: "texture", id: "tex-1" },
  })
  const raw = localStorage.getItem("character-studio")
  expect(raw).toBeTruthy()
  expect(JSON.parse(raw!).state.characters[0].task).toEqual({
    kind: "texture",
    id: "tex-1",
  })
})

test("persist keeps a failed character's last model", () => {
  useStudio.getState().upsert("a", {
    prompt: "A robot",
    stage: "failed",
    progress: 0,
    textured: true,
    clips: [],
    modelUrl: "/api/meshy/asset/texture/tex?file=model",
    error: "Rigging failed",
  })
  expect(persistStudio(useStudio.getState()).characters[0]).toMatchObject({
    stage: "failed",
    modelUrl: "/api/meshy/asset/texture/tex?file=model",
  })
})

test("persist keeps the gray mesh so a textured dissolve can resume", () => {
  useStudio.getState().upsert("a", {
    prompt: "A robot",
    stage: "rig",
    progress: 10,
    textured: true,
    clips: [],
    meshUrl: "/api/meshy/asset/mesh/mesh-1?file=model",
    modelUrl: "/api/meshy/asset/texture/tex?file=model",
  })
  expect(persistStudio(useStudio.getState()).characters[0]).toMatchObject({
    meshUrl: "/api/meshy/asset/mesh/mesh-1?file=model",
    modelUrl: "/api/meshy/asset/texture/tex?file=model",
  })
})

test("a version 2 save keeps its character under the new step names", () => {
  const migrated = migrateStudio(
    {
      activeId: "a",
      characters: [
        {
          id: "a",
          prompt: "A robot",
          stage: "rig",
          progress: 10,
          textured: true,
          clips: [],
          previewUrl: "/api/meshy/asset/preview/prev-1?file=model",
          modelUrl: "/api/meshy/asset/refine/ref-1?file=model",
          previewTaskId: "prev-1",
          refineTaskId: "ref-1",
          task: { kind: "refine", id: "ref-1" },
        },
      ],
    },
    2,
  )
  expect(migrated.characters[0]).toMatchObject({
    meshUrl: "/api/meshy/asset/mesh/prev-1?file=model",
    modelUrl: "/api/meshy/asset/texture/ref-1?file=model",
    meshTaskId: "prev-1",
    textureTaskId: "ref-1",
    task: { kind: "texture", id: "ref-1" },
  })
  expect(migrated.characters[0]).not.toHaveProperty("previewTaskId")
})
