# Using the Meshy cookbook

Pick the recipe that matches the user's input and outcome, then read its README, the
selected language's `main` file, and the shared client it imports.

| Input / outcome | Recipe |
|---|---|
| One image → character or prop GLB | `examples/01-image-to-3d-character` |
| One concept image → low-poly GLB at a chosen face count | `examples/02-image-to-low-poly-prop` |
| Description → concept image → textured prop GLB | `examples/03-text-to-hero-prop` |
| One to four product photos, front first → GLB and USDZ | `examples/04-photos-to-product-model` |
| One humanoid character image → rigged GLB/FBX with walk and run clips | `examples/05-image-to-rigged-character` |
| A style prompt → the low-poly oak restyled as a textured GLB with PBR maps | `examples/06-text-to-restyled-prop` |
| Description → untextured mesh → textured GLB, with Text to 3D, then Retexture | `examples/07-text-to-3d-prop` |
| One image → dense textured model → simplified quad mesh at a face budget, as GLB and FBX | `examples/08-image-to-simplified-prop` |
| One humanoid character image → rigged character with idle, jump and attack clips in one file, as GLB and FBX | `examples/09-image-to-animated-character` |
| One image → untextured mesh, a free printability check, then parts laid out on the build plate as 3MF and GLB | `examples/10-image-to-printable-parts` |
| One image → textured model → multi-color 3MF for a multi-filament printer, realistic or cartoon colors | `examples/11-image-to-multi-color-print` |
| One knob image → mesh → STL in millimetres with an 8-32 or M4 screw thread cut into the stem, checked for printing | `examples/12-image-to-threaded-knob` |
| One humanoid character image → GLB with idle, run and attack clips, compressed for the web and played in a three.js page | `examples/13-image-to-threejs-character` |
| Concept art plus a one-line prop description → a 5,000-face low-poly prop GLB painted in the art's style with Meshy N1 | `examples/14-image-to-style-matched-prop` |
| An asset description → a concept image, then a textured GLB made from it with the Meshy CLI and placed in an Unreal Engine 5.8 level through Unreal MCP, with no code | `examples/15-text-to-unreal-asset` |
| A character description → A-pose concept image → 30,000-triangle Smart Topology model → rigged FBX with walk and run, imported into Unreal Engine 5.8, with no code | `examples/16-text-to-unreal-character` |
| A web app: one sentence → textured, rigged, idling character on a 3D stage, directed by hand or by an AI agent, with library animations and described moves | `examples/17-character-studio` |

- A live run spends Meshy credits; each README states the amount. Tell the user the cost
  and wait for their approval before running, unless they already gave it.
- Use the language the user names or their project already uses. Otherwise use Python.
  Both versions send the same payloads.
- Read `MESHY_API_KEY` from the environment or a local `.env`. Never write it into code or
  ask for it in chat, and keep API calls on the server in browser apps.
- Custom inputs are positional arguments: an image path, a description, or photo paths;
  cookbooks 02 and 08 also take a face count after the image, cookbook 06 takes a style prompt
  first, then an optional image, cookbook 09 takes action ids first, then an optional image,
  cookbook 10 takes only an image, cookbook 11 takes a color style (realistic or cartoon) after the image,
  cookbook 12 takes a screw (8-32 or M4) first, then an optional image, cookbook 13 takes three action ids
  (idle, run, attack) first, then an optional image, and cookbook 14 takes a prop description first,
  then an optional concept art image. Leave the sample defaults in the code.
- Cookbook 15 has no code or `MESHY_API_KEY`. Follow its README: the Meshy CLI, signed in
  through the browser, makes the asset through the meshy-3d-agent skills, and Unreal MCP
  places it. Its prompts and MCP client configurations are in its `agent/` folder.
- Cookbook 16 has no code or `MESHY_API_KEY` either. Its prompts have the agent run three
  Meshy CLI commands (text-to-image, image-to-3d, rigging), each starting from the task
  before it; the user imports the FBX files into Unreal, and an optional prompt has the agent
  place the character in the level through Unreal MCP. Its prompts are in its `agent/` folder.
- Cookbook 17 is an application, a Next.js app in its `app/` folder, with no Python or
  `shared/` client. Read its README and `app/AGENTS.md`. The key goes in `app/.env` with
  `ALLOW_SERVER_MESHY=true` on the user's own machine, or in the app's API keys dialog;
  under `npm run dev` the app can use the Meshy CLI's sign-in instead.
  Nothing is spent until a person presses Generate in the page (38 credits a character,
  13 a described move, 3 for each library animation's first use on a character); never
  press those for the user without their approval.
- To adapt a recipe into a project, copy `shared/<language>/meshy.*` next to the pipeline
  and keep the payloads literal.
- When the user brings their own description or image prompt, write it with the matching
  skill in `skills/`: `meshy-text-to-3d-prompt` for cookbook 07,
  `meshy-image-prompt` for cookbooks 03, 14 and 16, `meshy-texture-prompt` for cookbook 06.
  Read its `SKILL.md`; it writes the prompt and settings and never calls Meshy.

- For creating, adapting, importing or placing assets in an Unreal project, use
  `skills/meshy-unreal/SKILL.md`. It supports 5.9 Preview with a 5.8 compatibility reference;
  use prompt-writing skills alone when only a prompt is requested. The Unreal skill loads
  them, when installed, to write the prompts for its paid stages. The Unreal skill's
  project checks, paid-operation authorization and save reporting apply to editor work.

## Maintaining and publishing recipes

- Preserve each README as the canonical tutorial. Keep its `recipe.yaml`, sample-result
  record, curated preview assets, and both implementations consistent.
- Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [publishing contract](scripts/README.md)
  before adding a recipe or changing its published structure.
- Run `python scripts/publish.py validate` and the offline checks documented in
  `CONTRIBUTING.md`. Publishing and tests must not spend Meshy credits.
- Keep a recipe's `slug` and `site.slug` stable when changing its folder name or display
  order. `site.slug` is its page URL on the cookbook site.
- A documentation edit or inspection of a saved artifact is not a new live verification;
  retain the original observation date and describe the evidence accurately.
