# Generate a 3D model from a description in two stages

Describe a retro toy rocket, and Meshy builds it in two stages: first an untextured mesh, then a texture pass that paints it. Your coding agent runs the recipe, and this guide explains each step and what to look for.

| Untextured mesh | Textured model |
|---|---|
| ![The untextured mesh of the rocket](assets/preview.png) | ![The textured retro toy rocket](assets/result.png) |

Both pictures are Meshy's own thumbnails of one recorded run: the same mesh before and after texturing. [Preview provenance](assets/SOURCES.md).

## What you'll make

The retro toy rocket comes back as a textured model built in two stages, which Meshy bills separately. The mesh stage, a Text to 3D task, reads your description and builds only the mesh, the shape, a surface made of many small triangles, so you can check the shape before paying for color. The texture stage, a Retexture task, takes that mesh and generates its textures, the images wrapped onto the mesh that give it color and material detail: a base color texture, the image that gives the mesh its colors, plus PBR maps, short for physically based rendering, three more images that tell a viewer how each part of the surface reflects light. You get a GLB, a file that packages the mesh and its textures together, plus a thumbnail of each stage.

Splitting the work is what makes this recipe useful: the mesh costs 20 credits and the textures 10, and the shape is settled after the first stage. Text to 3D can also make the textured model in one call for the same 30 credits; two stages let you check the shape before you pay for color, and texture the same mesh again with a different texture prompt, for 10 more credits, without rebuilding it. This recipe runs both stages back to back and saves the mesh's thumbnail between them.

To get there, you'll:

1. Give your coding agent the recipe and store your Meshy API key. No credits are spent.
2. See how the description is built.
3. Start the run and approve the credit cost.
4. Wait under a minute while Meshy builds the mesh.
5. Wait under a minute while Meshy paints the textures.
6. Turn it around and compare it with the description.

- **Start with:** A short description of one object. The retro toy rocket description shown in Step 2 is included.
- **Receive:** A textured 3D model (`textured-prop.glb`) and two thumbnails, one per stage.
- **Allow:** about two minutes for generation, plus time for first-time setup.
- **Budget:** about 30 Meshy credits for the default example: 20 to build the mesh and 10 to texture it.

These are recorded sample costs and timings, not guarantees. Your generated result will vary. [Check current API pricing](https://docs.meshy.ai/en/api/pricing) before you run it.

## Before you start

You need three things. None of them involves writing code.

1. **A Meshy account with API access.** Create an API key in the [Meshy Developer Platform](https://www.meshy.ai/developers/) and [check your credit balance](https://www.meshy.ai/settings/subscription). The default run spends about 30 credits.
2. **A coding agent.** That is an AI assistant such as Claude Code, Codex or Cursor that can open a folder on your computer and run commands for you. It handles installation, runs the recipe, and reports back in plain language.
3. **The example files.** [Download the cookbook files](https://github.com/meshy-dev/meshy-cookbook/archive/refs/heads/main.zip), unzip them, and open the extracted folder in your agent. Or skip the download and ask your agent to clone the [cookbook repository](https://github.com/meshy-dev/meshy-cookbook) for you. Either way, open the folder containing `AGENTS.md`, `examples`, and `shared`, so the agent can see everything it needs.

Optional: install [Blender](https://www.blender.org/download/), which is free, to turn the model around on your own computer. Without it, you can still inspect every result in your Meshy account, as Step 6 explains.

Keep your API key on your computer. The agent will help you create a local settings file named `.env`. Paste your key into that file yourself, never into chat.

Already comfortable running code? Jump to [Run it](#run-it) for the Python and TypeScript commands, and to [How it works](#how-it-works) for the API calls behind each step.

## Step 1: Give your agent the recipe

With the cookbook folder open in your agent, paste this prompt. It sets everything up without spending any credits: the agent fetches the cookbook if it is not there yet, installs what the recipe needs, and helps you store your key in the local settings file.

```text
If the Meshy cookbook folder is not already open, clone https://github.com/meshy-dev/meshy-cookbook and work inside it. Read AGENTS.md and examples/07-text-to-3d-prop/README.md. Set up everything this recipe needs, using Python unless my project already uses TypeScript. Help me store MESHY_API_KEY in a local .env file without asking me to paste the key into chat. Do not start any generation yet. When setup is done, explain in plain language what the run will do, stage by stage, and how many credits it will cost.
```

Follow the agent's instructions and paste your key into the settings file yourself. This step is done when the agent confirms the key is in place and quotes a cost of about 30 credits.

## Step 2: See how the description is built

The description is the one input you write, and both stages read it. The mesh stage uses the object and its parts to build the shape. The texture stage uses the colors and materials to generate the textures. The included description follows one pattern: name the object, name its parts with their colors and materials, set how it stands, and set the style.

| The description says | What it does |
|---|---|
| A retro toy rocket ship | Names one object. A toy, so the proportions come out rounded and simple. |
| a rounded silver body with a red nose cone, three red tail fins | Names the parts and gives each one a color and a material. The shape comes from the parts, the textures from the colors. |
| a round porthole window on the side | Adds one detail that is easy to find on the finished model. |
| standing upright on its fins | Sets how the rocket stands, so it is built standing up rather than lying on its side. |
| Stylized hand-painted game prop | Sets the style, so the textures come out with clean, flat colors rather than photographic detail. |

Keep the description under 800 characters and describe one object. A scene with several objects or a character in a pose gives a poorer result. For this walkthrough, keep the included description. [Try your own idea](#try-your-own-idea) reuses the same pattern for a different object.

## Step 3: Start the run and approve the cost

Paste this prompt. The agent quotes the cost and waits for your approval before anything is generated.

```text
Run cookbook 07, the text-to-3d recipe, with the included rocket description and the default settings. Tell me the expected credit cost and wait for my approval before generating. While it runs, tell me when each stage finishes. When everything is done, show me where the files were saved.
```

Expect a quote of about 20 credits to build the mesh and 10 to texture it. Once you approve, the recipe runs both stages back to back and the agent reports progress. The whole run takes about two minutes, so keep the terminal open and read ahead to see what is happening.

## Step 4: Meshy builds the mesh

This stage takes under a minute. It reads the description and builds a complete mesh from it, with no texture: the body, the nose cone, the three fins and the porthole, as one surface of many small triangles. Expect a few hundred thousand triangles. The recipe keeps the mesh at that density; the [simplify recipe](../08-image-to-simplified-prop/) shows how to bring a dense mesh down to a face count you choose afterwards.

| The mesh, exactly as it comes back from the first stage: the shape, with no texture |
|---|
| ![The untextured mesh of the rocket](assets/preview.png) |

As soon as this stage finishes, the recipe saves this picture as `mesh-thumbnail.png` in the output folder. The gray surface is expected: the mesh has no texture yet. This is why the work is split in two: count the fins, find the porthole and look at the nose cone now, because the textures in the next stage cannot fix a missing part.

## Step 5: Meshy paints the textures

This stage takes under a minute. It is a Retexture task: it takes the mesh, which never leaves Meshy between the two stages, and:

1. **Unwraps the mesh.** It creates the UV layout, the map that says which spot on a texture image lands on which triangle of the mesh, by cutting the surface into flat pieces arranged on one square image.
2. **Generates the base color texture.** From the description, it fills each piece with the colors of the part it belongs to: silver for the body, red for the nose cone and fins, a cyan glass for the porthole.
3. **Generates the PBR maps.** The recipe asks for them, and they are three more images in the same layout. A metallic map marks which parts are metal, and for this rocket it is light over the silver body and dark over the red parts and the glass. A roughness map marks which parts are polished or matte. A normal map makes the surface shade as if it had fine bumps and dents, without adding any geometry, and this is where the panel lines and rivets live.

| The textured rocket. The mesh is the one above; the silver, the red, the rivets and the porthole glass are all in the textures |
|---|
| ![The textured retro toy rocket](assets/result.png) |

One limit to know: the recipe does not pause between the two stages, so the texture stage paints whatever mesh came back. If the shape is wrong, the fix is a changed description and a new run, not a second texture pass.

## Step 6: Turn it around and compare it with the description

When the agent reports that everything is done, the output folder inside the recipe's `python` or `typescript` folder holds three files:

| File | What it is |
|---|---|
| `textured-prop.glb` | The rocket mesh with its base color texture and PBR maps packed inside. Start here. |
| `textured-prop-thumbnail.png` | A still preview of the textured rocket. |
| `mesh-thumbnail.png` | The untextured mesh from Step 4, for comparison. |

You don't need to install anything to take a first look. Open the [API console logs](https://www.meshy.ai/api-console/logs) in your Meshy account: every generation made with your key is listed there, and you can rotate and inspect the textured rocket in the browser, next to its untextured mesh. To open the downloaded file instead, open Blender and choose **File → Import → glTF 2.0**, then pick `textured-prop.glb`. Drag with the middle mouse button to orbit around it. Or ask your agent:

```text
Help me look at output/textured-prop.glb from all sides and compare it with output/mesh-thumbnail.png. If Blender is installed, open the file there. Otherwise suggest a free viewer that opens GLB files and help me open the file in it.
```

Check the model against the description, one part at a time: three fins, one porthole, a red nose cone, a silver body, standing upright. Then look at the back. The description says nothing about it, so check that the panel lines and the color continue around the body. A part that is missing or doubled is a shape problem from Step 4; a smeared patch or a visible seam where two pieces of the texture layout meet is a texture problem from Step 5.

What comes next depends on what you want:

- **A different object:** [Try your own idea](#try-your-own-idea) runs the recipe again with a new description. Each description is a new paid generation.
- **Fewer triangles:** the [simplify recipe](../08-image-to-simplified-prop/) rebuilds a dense model as a quad mesh at a face count you choose, keeping its textures.
- **Start from a picture instead:** the [character recipe](../01-image-to-3d-character/) builds a model from an image, and the [hero prop recipe](../03-text-to-hero-prop/) generates a concept image from a description first, then builds the model from that image.

## Try your own idea

Write a description following the pattern from [Step 2](#step-2-see-how-the-description-is-built): name one object, name its parts with their colors and materials, set how it stands, and set a style. For example: "A small ceramic teapot: a round pale blue glazed body, a curved spout, a rounded wooden handle, a lid with a knob on top. Stylized hand-painted game prop." Then paste this prompt.

```text
Use cookbook 07 with this description: A small ceramic teapot: a round pale blue glazed body, a curved spout, a rounded wooden handle, a lid with a knob on top. Stylized hand-painted game prop. Archive any previous output before starting. Explain the expected credit cost and wait for my approval before generating.
```

Save a copy of your first result before generating another version. Changing the description creates a new paid generation.

## If something goes wrong

- **The key is missing or rejected:** ask your agent to check that the local `.env` file is in the language folder and contains `MESHY_API_KEY`. Do not paste the key into chat.
- **The run cannot start:** check API access and available credits in your Meshy account, and ask the agent to explain the error before retrying.
- **Progress stops or a download fails:** ask your agent to resume the saved run. The recipe records each stage as it finishes, so a mesh that was already built is not paid for twice. If the agent reports that it cannot tell whether a request went through, have it check Meshy's task history before continuing.
- **The texture stage fails:** it needs a mesh task that Meshy still keeps, which outside Enterprise plans is three days after it finishes. Ask your agent to read the error message with you. If the mesh has expired, archive the output folder and run again.
- **The result looks different from the example:** each generation can vary. Check the description against [Step 2](#step-2-see-how-the-description-is-built) with your agent before paying for another run.

## Technical details

**Endpoints:** `POST /openapi/v2/text-to-3d` (`should_texture: false`) → `GET /openapi/v2/tasks/:id`, then `POST /openapi/v2/retexture` → `GET /openapi/v2/tasks/:id`\
**Languages:** Python 3.10+ · TypeScript (Node 22+)\
**Source:** [Python](python/main.py) · [TypeScript](typescript/main.ts)\
**Last verified run measurements:** December 2, 2026 · [Sample result](sample-result.json)

Text to 3D makes a textured model in one call unless the request sends `should_texture: false`, which stops the task at the untextured mesh. This recipe does that, then textures the finished mesh task with Retexture, given its `id` as `input_task_id`, Meshy 7 as the `texture_model` and the same description as the `texture_prompt`. The two tasks cost the same 30 credits as one textured call. The recipe runs both back to back, checkpoints each task ID, and downloads the textured GLB. The shared client sends every request to `/openapi/v2` and reads every task from `GET /openapi/v2/tasks/:id`, with the results under `output`. The [hero prop recipe](../03-text-to-hero-prop/) is the other route from a description: text-to-image first, then image-to-3d from the concept image.

## Run it

Complete [Before you start](#before-you-start) to configure API access and your key. Review the estimated budget above before running.

Clone once, then choose one language and run its commands from the repository root:

    git clone https://github.com/meshy-dev/meshy-cookbook.git
    cd meshy-cookbook

**Python**

    cd examples/07-text-to-3d-prop/python
    python3 -m venv .venv && source .venv/bin/activate
    cp .env.example .env          # paste your key
    pip install -r requirements.txt
    python main.py

**TypeScript**

    cd examples/07-text-to-3d-prop/typescript
    cp .env.example .env          # paste your key
    npm install
    npm start

You get `output/textured-prop.glb` and two 512 px previews at `output/mesh-thumbnail.png` and `output/textured-prop-thumbnail.png`. Open the GLB in Blender with File > Import > glTF 2.0.

To use your own description, pass it in quotes:

    python main.py "A small ceramic teapot: a round pale blue glazed body, a curved spout, a rounded wooden handle. Stylized hand-painted game prop."
    npm start -- "A small ceramic teapot: a round pale blue glazed body, a curved spout, a rounded wooden handle. Stylized hand-painted game prop."

The description can be up to 800 characters.

### Resume an interrupted run

The script saves the description and the task IDs in `output/run.json`. If a poll, download or the texture stage is interrupted, continue the same run from the same language directory:

    python main.py --resume
    npm start -- --resume

Resume reuses saved tasks and creates only stages that have not started. Starting the texture stage still costs its 10 credits. If the texture task is already saved, resume retrieves it directly and reports texture credits only. Resume before the results expire; the recorded retention period is three days outside Enterprise.

A normal run refuses to start when `output/run.json` already exists. To generate again, archive the current `output/` directory first. Passing a different description with `--resume` is rejected.

If execution stops while a create request is in flight, the checkpoint may contain a `creating` marker without its task ID. The script stops rather than risk duplicate charges. Check the Meshy task history for the submitted request; if it exists, put its ID in `mesh_task_id` or `texture_task_id` as appropriate and set `creating` to `null` before resuming. If no task was created, clear the marker only after confirming that. When Meshy refuses a request outright, for example with a 402 for missing credits or a 400 for an invalid parameter, no task exists, so the script clears the marker itself before it stops. Fix the cause, correcting the input saved in `output/run.json` if that is what Meshy refused, and `--resume` retries that stage. The checkpoint contains no API key or signed download URLs.

## How it works

The excerpts below show the API calls from the Python runner. The full [Python](python/main.py) and [TypeScript](typescript/main.ts) sources also checkpoint each stage and skip creation when resuming a saved task.

1. **Build the mesh.** `client.create` POSTs the description to `/openapi/v2/text-to-3d` with `should_texture` off, so the task stops at the untextured mesh, remeshing off so the dense mesh is kept, and GLB as the only format.

```python
mesh_id = client.create(
    "text-to-3d",
    {
        "prompt": state["prompt"],
        "should_texture": False,
        "should_remesh": False,
        "target_formats": ["glb"],
    },
)
```

2. **Wait for the mesh and save its preview.** `client.wait` GETs `/openapi/v2/tasks/:id` until the mesh task succeeds.

```python
mesh = client.wait(mesh_id, label="mesh")
client.download(mesh["output"]["thumbnail_url"], output / "mesh-thumbnail.png")
```

3. **Texture it.** `client.create` POSTs to `/openapi/v2/retexture` with `input_task_id` pointing at the mesh task, so the mesh never leaves Meshy, Meshy 7 as the texture model, the description as the texture prompt, and PBR maps turned on.

```python
texture_id = client.create(
    "retexture",
    {
        "input_task_id": mesh_id,
        "texture_model": "meshy-7",
        "texture_prompt": state["prompt"],
        "enable_pbr": True,
        "target_formats": ["glb"],
    },
)
```

4. **Download the model and its preview.**

```python
task = client.wait(texture_id, label="texture")
client.download(task["output"]["model_urls"]["glb"], output / "textured-prop.glb")
client.download(task["output"]["thumbnail_url"], output / "textured-prop-thumbnail.png")
```

   The texture task also lists the base color, metallic, roughness and normal maps under `output.texture_urls`, which the recipe does not download. The GLB packs the same maps as three 2048 × 2048 images: a JPEG base color, a PNG that combines metallic and roughness, which is how glTF stores them, and a PNG normal map.

## What you get

These are measurements of the two recorded sample runs of December 2, 2026, one per language. The pictures above come from an earlier run of the same description, on September 27, 2026.

| File | Contents |
|---|---|
| `textured-prop.glb` | 214,616 to 264,308 triangles; 124,837 to 154,367 vertices; one material with three embedded 2048 × 2048 images (a JPEG base color and two PNGs); 14.6 to 16.5 MB; 1.90 m tall |
| `mesh-thumbnail.png`, `textured-prop-thumbnail.png` | 512 × 512 previews |

The mesh stage took 33 to 42 seconds and the texture stage 36 to 40 seconds; each language's run finished in 74 to 87 seconds from start to files on disk. Each run cost 20 credits for the mesh and 10 for the texture, read from `consumed_credits`. The tasks' `input` echoes only the parameters the recipe sent, so it has no `ai_model`.

## Parameters worth changing

| Parameter | We use | Why |
|---|---|---|
| [`should_texture`](https://docs.meshy.ai/en/api/v2/text-to-3d#create-a-text-to-3d-task) (Text to 3D) | `false` | Stops the first task at the mesh, for 20 credits. Leave it out, and add a `texture_model`, to get the textured model from one call for the same 30 credits, without the stop between stages |
| [`prompt`](https://docs.meshy.ai/en/api/v2/text-to-3d#create-a-text-to-3d-task) | the description | Up to 800 characters; one object with its parts, colors and style |
| [`should_remesh`](https://docs.meshy.ai/en/api/v2/text-to-3d#create-a-text-to-3d-task) | `false` | Keeps the dense mesh. `true` with `target_polycount` simplifies inside the task; the [simplify recipe](../08-image-to-simplified-prop/) does it as a separate task with quad topology |
| [`geometry_resolution`](https://docs.meshy.ai/en/api/v2/text-to-3d#create-a-text-to-3d-task) | omitted (`standard`) | `2k` or `4k` runs the Ultra geometry pass for 5 more credits, with Meshy 7.1 |
| [`pose_mode`](https://docs.meshy.ai/en/api/v2/text-to-3d#create-a-text-to-3d-task) | omitted | `a-pose` or `t-pose` for a character that will be rigged; not needed for a prop |
| [`input_task_id`](https://docs.meshy.ai/en/api/v2/retexture#create-a-retexture-task) (Retexture) | the mesh task ID | Any Text to 3D task Meshy still keeps. Texturing the same mesh again costs 10 credits |
| [`texture_model`](https://docs.meshy.ai/en/api/v2/retexture#create-a-retexture-task) | `"meshy-7"` | Required. Meshy 7 reads a text prompt and paints PBR maps at up to 8K. `"meshy-n1"` paints from reference images only, with no text prompt, and `"meshy-6-lite"` makes 2K textures; [compare them](https://docs.meshy.ai/en/api/v2/models#texture-models) |
| [`texture_prompt`](https://docs.meshy.ai/en/api/v2/retexture#create-a-retexture-task) | the description | Up to 800 characters. Send a different one, such as a new paint scheme, to restyle the same rocket, or send `texture_image_url` instead to paint from a picture |
| [`enable_pbr`](https://docs.meshy.ai/en/api/v2/retexture#create-a-retexture-task) | `true` | Adds the metallic, roughness and normal maps. Off, the texture stage returns the base color texture only |
| [`texture_resolution`](https://docs.meshy.ai/en/api/v2/retexture#create-a-retexture-task) | omitted (`2k`) | `4k` costs the same 10 credits; `8k` costs 15 |
| [`target_formats`](https://docs.meshy.ai/en/api/v2/text-to-3d#create-a-text-to-3d-task) | `["glb"]` on both tasks | Add `"fbx"` for Unity or Unreal, or `"usdz"` for Apple AR Quick Look, to the texture task. Omitted on Text to 3D, every format except `3mf` is generated (GLB, OBJ, FBX, STL and USDZ) and the task takes longer |

`ai_model` is omitted on the mesh task, so it follows the API's current default, Meshy 7.1.
