# Published sample previews

These files come from the live Python run of December 2, 2026 on Meshy API v2 (image-to-3d task `01a2389e-32b4-73c4-8cd4-000ec1c81464`, rigging task `01a2389f-b85c-703e-a3e3-0d14d72569fc`, animation task `01a238a0-1a28-707f-b09d-776213d1a9b0`). They were inspected locally on December 2, 2026.

| Published asset | Source | SHA-256 of source |
|---|---|---|
| `result.png` | `python/output/character-thumbnail.png`, copied unmodified: the image-to-3d thumbnail, before rigging | `251fa6c8ded6d5b5fdc06e202c4ac1d70a73fa76429c5fb39c1157ae27934182` |
| `clips.svg` | `python/output/animated-character.glb` | `d7660dd9867c781ff7c5c897796a84abfe9500c3ec548ccc3303703de4132952` |
| `idle.gif`, `jump.gif`, `attack.gif` | `python/output/animated-character.glb`, rendered in Blender | `d7660dd9867c781ff7c5c897796a84abfe9500c3ec548ccc3303703de4132952` |

`clips.svg` is a side orthographic projection of the 28 joints of `skins[0]`, connected to their parent joints, at four evenly spaced moments of each of the file's three animation clips (`Idle`, 4.0 s; `Regular_Jump`, 1.9 s; `Attack`, 2.8 s), one row per clip. The joint positions come from the file's own node transforms and animation samplers, with linear interpolation. It is a geometry diagram, not an API thumbnail or a render.

`idle.gif`, `jump.gif` and `attack.gif` are renders of the same GLB in Blender 5.0 (EEVEE, standard view transform, a sun and a fill light, a light gray world) through a fixed orthographic three-quarter camera framed on each clip's full extent. Every second frame of the clip was rendered at 300 × 380 pixels, scaled to 240 × 304, and assembled into a looping GIF at 12 frames per second with a 64-color palette and no dithering. They are renders of one observed output, not API thumbnails, and the lighting and camera are the render's, not Meshy's.

See [input provenance](../input/SOURCES.md) for the sample input.

These are previews of one observed output. The ignored runtime GLB and FBX files are not part of the repository or a public download. Generation can produce different results.
