# Published sample previews

These files come from the live Python run of December 2, 2026 on Meshy API v2 (image-to-3d task `01a2389e-32c1-71b8-8ef8-f9aabd5dfeca`, rigging task `01a2389f-c4da-770d-879d-2d188e037614`). They were inspected locally on December 2, 2026.

| Published asset | Source | SHA-256 of source |
|---|---|---|
| `result.png` | `python/output/character-thumbnail.png`, copied unmodified: the image-to-3d thumbnail, before rigging | `497306e76e8b6eba472f1f218be191d4e248fb48c9d007997c057a5413b103f6` |
| `skeleton.svg` | `python/output/rigged-character.glb` | `dfc1439b2ff7b805b90de1fd17cbbb8a04a2d69a3a9a4402f49791216f73eafc` |
| `walk-cycle.svg` | `python/output/walking.glb` | `ca8318bd4649b8f6fc09bf24c90ed150131e2703962a6033295ef3b7b622e769` |

`skeleton.svg` is a front orthographic projection. It draws every twelfth mesh vertex, skinned to its rest pose, as a dot and the 28 joints of `skins[0]` at their rest-pose world positions, connected to their parent joints. `walk-cycle.svg` is a side orthographic projection of the same bones at six evenly spaced times of the 1.03-second walking animation, each moment centered on its hips. The joint positions come from the file's own node transforms and animation samplers, with linear interpolation. Both are geometry diagrams, not API thumbnails or renders.

See [input provenance](../input/SOURCES.md) for the sample input.

These are previews of one observed output. The ignored runtime GLB and FBX files are not part of the repository or a public download. Generation can produce different results.
