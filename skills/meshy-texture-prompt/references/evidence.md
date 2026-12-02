# Evidence: texture prompts

Live runs from 2026-10-07. Texture stages textured an untextured Text to 3D mesh on `latest` with the prompt as `texture_prompt` and `enable_pbr: true`, as Retexture with `input_task_id` does now; Retexture runs sent the prompt as Retexture's text prompt, the field named `texture_prompt` on `POST /openapi/v2/retexture`, on a remeshed dwarf mesh. Results were judged from the 512-pixel thumbnails, so fine detail such as scratches could not be checked. One sample per arm unless a count is given.

## Formula versus bare prompt (helmet texture stage, 10 credits each)

| Arm | Prompt | Result |
|---|---|---|
| Bare | "iron helmet" | Plain grey steel, light rust, rivets the same color as the shell |
| Formula | "Realistic medieval style. Dome and visor: dark hammered iron with fine scratches. Rivets: brass. Top ridge: polished steel. Cheek guards: dark iron with an engraved vine pattern along the edges. Moderate wear, light rust in the dents and around the rivets. Satin finish on the metal." | Brass rivets, dark iron, rust patches, engraved vine pattern |

The skill's example replaces "Top ridge" with "The raised strip running over the top", which has not been tested.

## What the detailed texture stages followed and missed

| Prompt asked for | Texture produced |
|---|---|
| Rivets: brass | Brass rivets |
| Top ridge: polished steel | Dark, same as the shell |
| Cheek guards: engraved vine pattern along the edges | Engraving beside the eye slit |
| Dome and visor: dark hammered iron | Dark blue-black metal; hammered texture not visible at thumbnail size |
| Face and hands: warm tan skin, rosy cheeks and nose | As asked |
| Beard and hair: grey with lighter streaks | As asked |
| Tunic: faded red wool with a visible weave | As asked |
| Apron, belt and boots: dark brown leather with scuffs and small burn marks on the apron | Belt and boots brown leather; apron charcoal grey |
| Stylized hand-painted style | Smooth 3D-render look |

Dwarf prompt: "Stylized hand-painted style. Face and hands: warm tan skin with rosy cheeks and nose. Beard and hair: grey with lighter streaks. Tunic: faded red wool with a visible weave. Apron, belt and boots: dark brown leather with scuffs and small burn marks on the apron. Moderate wear on the apron and boots. Matte skin and cloth, slight sheen on the leather."

## The apron: color words and damage words (Retexture on the remeshed dwarf, 10 credits each)

Only the apron slot changed between runs; the rest of the prompt was the dwarf prompt above with "Stylized game-art style" and the apron given its own slot.

| Apron slot | Apron color |
|---|---|
| Dark brown leather with scuffs and small burn marks | Charcoal grey |
| Dark brown leather with scuffs | Dark grey-brown |
| Brown leather | Muted grey-brown |
| Saddle-brown leather (3 runs) | Warm brown in all 3 |
| Saddle-brown leather with small burn marks | Warm brown, slightly redder |

Generic color words drifted toward grey, and "small burn marks" pushed "dark brown" to charcoal. A specific hue held in 4 of 4 runs, including the run with burn marks. The apron came out charcoal whether grouped with the belt and boots or given its own slot, so the grouping was not the cause.

## Sources

- [Text to 3D API](https://docs.meshy.ai/en/api/v2/text-to-3d): `texture_prompt` max 800 characters; a textured request needs `texture_model`; `enable_pbr` default false; sending both `texture_prompt` and `texture_image_url` returns `400`.
- [Image to 3D API](https://docs.meshy.ai/en/api/v2/image-to-3d): `texture_prompt` max 800 characters; sending both `texture_prompt` and `texture_image_url` returns `400`.
- [Image to 3D API](https://docs.meshy.ai/en/api/v2/image-to-3d) and [Models](https://docs.meshy.ai/en/api/v2/models): `texture_model` (`meshy-7`, `meshy-n1`, `meshy-6-lite`) picks the texture model in the same task with any `ai_model` at no change in price, and has no default; `meshy-n1` paints a 2K base color from images only and returns `400` for `texture_prompt`, `enable_pbr: true`, `4k` and `8k`.
- [Retexture API](https://docs.meshy.ai/en/api/v2/retexture): `texture_model` required; `texture_prompt` max 800 characters; send exactly one of `texture_prompt`, `texture_image_url` and `multiview_image_urls`; `multiview_image_urls` needs `meshy-7` or `meshy-n1`; `enable_pbr` default false; 8K costs 15 credits.
- [Prompting Best Practices](https://docs.meshy.ai/webapp/guides/prompting): "stone and wood and metal and glass" listed as too many materials.
- [AI Texturing guide](https://docs.meshy.ai/webapp/guides/3d-model/ai-texturing): troubleshooting advice to add material, era, wear and color descriptors.
- [UV Unwrap API](https://docs.meshy.ai/en/api/v2/uv-unwrap): a mesh over its face limit returns `400` with the limit in the message; run Remesh first. 5 credits.
