# Published sample previews

These files come from the live Python run of December 2, 2026 on Meshy API v2 (image-to-3d task `01a2389e-32c4-7534-ba81-065b31fc976e`, remesh task `01a2389f-7607-729a-a73a-f13c87f3937b`) and from four extra remeshes of the same image-to-3d task made the same day for the face-budget comparison. They were inspected locally the same day.

| Published asset | Source | SHA-256 of source |
|---|---|---|
| `dense.png` | `python/output/dense-prop-thumbnail.png`, copied unmodified: the image-to-3d task's thumbnail | `31892f95495a893ea6860fd7193caa4034e21a5deffb0027627b36c237f94f4e` |
| `result.png` | `python/output/simplified-prop-thumbnail.png`, copied unmodified: the remesh task's thumbnail | `14176bf607dd0708dc7c58b882603ccdcd2cf272176efe204a518af99e035b0f` |
| `wireframe.png` | Geometry diagram rendered from `python/output/simplified-prop.fbx` (19,833 faces: 19,807 quads and 26 triangles) | `37da5456b7a26ae4bf1590564254f26b3ed6a11a09acf21e1be08fbf25034d67` |
| `faces-2000.png` | Geometry diagram rendered from the FBX of remesh task `01a238a2-62e0-717c-ab4c-26a9375d7a1a` (quad, target 2,000; 2,429 faces) | `646522ea190db26785107622d6179766e76e885d45777611d5553924d39f1c21` |
| `faces-5000.png` | Geometry diagram rendered from the FBX of remesh task `01a238a2-62d5-7548-bf0a-55878a08fb57` (quad, target 5,000; 5,670 faces) | `cd120b661e1f528a9fc00fcbe78018aa220d76b09bf1fe56306809cdeb82ed30` |
| `faces-20000.png` | Geometry diagram rendered from `python/output/simplified-prop.fbx`, the pictured run (quad, target 20,000; 19,833 faces) | `37da5456b7a26ae4bf1590564254f26b3ed6a11a09acf21e1be08fbf25034d67` |
| `faces-100000.png` | Geometry diagram rendered from the FBX of remesh task `01a238a2-62ec-7414-ad8a-860ad437798c` (quad, target 100,000; 98,092 faces) | `550feb6ed502c8123b967496c6449156c078bd9a408f0fc785bc7c40e4dc64f4` |

The wireframe diagrams are orthographic renders made in Blender 5.0 (Workbench engine, flat lighting) of the actual FBX files, imported so the quads stay quads: a light solid copy of the mesh hides the back edges and a dark copy with a Wireframe modifier draws every edge. `wireframe.png` is a close-up of the front of the chest around the padlock; the four `faces-*.png` files show the whole chest from the same front three-quarter direction. The meshes were not regenerated, simplified or edited. They are geometry diagrams, not API thumbnails.

See [input provenance](../input/SOURCES.md) for the sample input.

These are previews of one observed output. The ignored runtime GLB and FBX files are not part of the repository or a public download. Generation can produce different results.
