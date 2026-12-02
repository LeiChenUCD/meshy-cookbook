# Published sample previews

These files come from the live Python run of September 27, 2026, when the recipe made both stages as Text to 3D tasks: an untextured mesh task (`01a0e4a2-9445-7316-b7a5-469fb7c21716`), then a task that textured that mesh (`01a0e4a3-8bd9-72eb-a15a-67b8ff8a503a`). The recipe now textures the mesh with Retexture, at the same cost. The files were inspected locally the same day.

| Published asset | Source | SHA-256 of source |
|---|---|---|
| `preview.png` | `python/output/preview-thumbnail.png`, copied unmodified: the mesh task's thumbnail, the untextured mesh. The recipe now saves this file as `mesh-thumbnail.png` | `16eb2bcfbe0d543304d4fc8fffb52862b8330449c69509a5d50c2057ca4d1cb6` |
| `result.png` | `python/output/textured-prop-thumbnail.png`, copied unmodified: the texture task's thumbnail | `9062cec76fa26633952b26356586ade449ca2335f067297496410334dfde87a0` |

Both are Meshy's own 512 × 512 previews of the same run; no pixels were edited. The description that produced them is the default prompt in both runners:

> A retro toy rocket ship: a rounded silver body with a red nose cone, three red tail fins, a round porthole window on the side, standing upright on its fins. Stylized hand-painted game prop.

These are previews of one observed output. The ignored runtime GLB is not part of the repository or a public download. Generation can produce different results.
