# Pixel Composer Mobile

Each milestone targets a separately testable APK on the mobile branch. The desktop GameMaker project stays independent. The Android app uses an offline WebView renderer and Android's document picker. The renderer implements a subset of the desktop node concepts, with its own versioned project format. Compatibility is a goal to measure against desktop fixtures, never assumed.

| APK | Scope | Test gate |
| --- | --- | --- |
| 0.1 | Touch graph, generators, image input, filters, blending, undo, local draft, portable mobile projects and PNG output | Compose a branching graph, edit it and reopen the project offline on a phone |
| 0.2 | Larger canvases, drawing with brushes and selection, palettes, masks, transforms, more color and procedural effects, graph groups and presets | Recreate representative static desktop effects and compare exported pixels |
| 0.3 | Timeline, parameter keyframes, playback, animated sources, sprite sheets and GIF export | Reopen a timed composition and export matching frames |
| 0.4 | Desktop file adapter for supported nodes, subgraphs, variables, arrays and expressions, node coverage report and unsupported-node preservation | Round-trip a desktop fixture suite, reporting any lost behavior before writing |
| 0.5 | Profile and expand rendering, shaders, simulations, lighting and supported 3D workflows, accessibility and memory testing | Publish node-by-node, parameter and file compatibility results with device limits |
| 0.6 | Project recovery, four mobile workspaces, interactive graph, direct manipulation, pen controls, signing support, model and execution separation | Exercise editing, rewiring, recovery, import and export in Chrome, measure cache behavior and install over a lower build on Android 15 |
| 0.7 | Worker previews and exports, compact history, shared node registry, schema migration and pinned signing identity | Verify 140 v0.6 reference frames, retain 40 undo steps with an embedded image and reopen an upgraded draft on Android 15 |
| 0.7.5 | GPU and CPU graph evaluation, reusable surfaces, memory limits, binary assets, delta history, adaptive drafts, streamed exports and on-device profiling | Compare GPU passes with CPU fixtures, recover from context loss, verify eviction, restore binary drafts and save an animated GIF through Android's picker |
| 0.8.0 | Signed inputs, dependency-based display order, stylus and canvas controls, project templates and an optional project assistant | Exercise both signs, graph insertion, pen events, session persistence, scoped tool use, undo and native connection settings |
| 0.9.0 | Offline desktop library, searchable node catalog, expanded surface renderer, value folding, graph inspection and partial keyframe import | Check all 115 original graphs, render mapped outputs, verify a signed upgrade from 0.8.0 |
| 0.10.0 | Desktop geometry, materials, sprite particles, paths, temporal sampling and visual regression checks | Render all 15 sample graphs, check 14 against saved cover thresholds and verify upgrade from 0.9.0 |
| 0.11.0 | Imported shader precision, procedural textures, outlines, profile-based cylinder scenes, alpha and exposure | Require 36 byte-exact desktop OpenGL cases, check saved previews and verify the upgrade from 0.10.0 |
| 0.12.0 | Shape fields, material lighting, masks, glow and animated effects | Check 44 exact OpenGL cases, the 14 mapped covers and upgrade from 0.11.0 |
| 0.13.0 | Full turns, solid padding, Blobify, sparse blur, smear, strokes, particle scheduling and spawn paths | Check 51 exact OpenGL cases, compare unrounded errors against 0.12.0 and upgrade on Android 15 |
| 0.14.0 | Local texture sizes, seeded noise, wide outlines, palette modes, radial color shifts, line width and sprite timing | Check 55 exact OpenGL cases, compare unrounded errors against 0.13.0 and upgrade on Android 15 |
| 0.15.0 | Six-digit emitter seeds, bridge and map scatter, mesh strands, palette subdivisions, ellipse border spawns and sprite origins | Check 82 tests, 55 OpenGL cases, all sample covers and the 0.14.0 upgrade |
| 0.16.0 | Direction filters, animated noise and displacement, subdivision and path controls, optional particle camera, bounded loop playback | Test individual layers, run 86 tests, compare fixed frames and verify the 0.15.0 upgrade |
| 0.17.0 | Desktop sequence for shapes, subdivision, path scatter and strands. Live maps, fractional keyframes and structured inputs | Compare independent arithmetic models, restore seeds, test map routing and validate the 0.16.0 upgrade |
| 0.18.0 | Smoke density and cached particles, legacy color and strand sampling, off-canvas gradients and linked camera views | Check layer outputs, replay seeks, regression scores and the Android 15 upgrade |
| 0.19.0 | Directional FXAA, threshold controls, strand dynamics, smoke buffer ordering and optional particle transforms | Replay the desktop shaders, probe one setting at a time and verify upgrade from 0.18.0 |
| 0.20.0 | PXC wiring and settings, linked Outline socket, particle rebound, junctions, temporary compiled subproject outputs and playback across tabs | Check source round trips, master connections, frame reuse, mobile layouts and Android 15 update |
| 0.21.0 | Editable mesh, material, scene and camera stages, particle slot replay, smoke domain, emitter, serialized frame arrays and feedback | Test 24 live frames against the embedded desktop cache, random seeks, edited scene outputs and Android upgrade |

## Remaining work after 0.21.0

- Compare native color, normals and depth on the camera at a known frame. Extend particle instancing beyond cuboids, verify clipping, per-face materials and lighting, and measure the cost on phones. Validate a native desktop re-open of modified PXC connections.
- Capture the smoke particle and feedback stages after the verified density array. Test general sheet assembly, frame padding and export. Recheck the first nonzero input residual at frame 2 and the peak at frame 13 on other domain sizes.

- Compare edited files in native desktop builds. Extend typed 3D inputs and particle path objects. Check palette region coordinates and Perlin phase on devices. Profile subproject boundaries and extend port reuse to history without invalidating temporal results.


- Capture native smoke feedback, region boundaries before distance mapping, wall depth and strand tips at matching frames. Retain the original seeds and projection for the comparisons.

- Compare the projected particle positions, birth order, color selection and preroll against a native camera trace. Profile the normal and shadow passes during fast playback. Check that the debugger can still display the normal layer.
- Expand typed ports and animated inputs. Raw desktop controls and renderer behavior need separate coverage checks. Use the socket report to prioritize untouched controls. Compare strand forces, shadows and mapped texture sampling with native layers.

- Run the README trace probe on a native desktop runner and capture intermediate layers at fixed seeds. Start with seed 755153 and capture the second shape choice, the raw mask and the final cutout. Collect emitter birth positions, velocities and sizes before changing rectangle placement or the 3D projection.

- Export reference RGBA frames from the desktop runtime at known frame numbers and resolutions. Use `android/tests/check-export.py` to compare native frames and isolate the first layer that diverges. Test alpha, edges, color and timing independently. Keep the saved cover checks as a smoke test.
- Profile continuous dragging, playback, memory and the native document picker on physical phones. Verify large projects on low-memory phones before expanding the current device tiers.
- Test hover and pressure on physical S Pen hardware and live tool calling with the configured Qwen host.
- Prioritize the [remaining unmapped outputs](example-coverage.csv). Compare Smoke Explosion advection, feedback decay and sheet timing with native layers. Compare the wall material and lighting in Sci-fi Hex Hole, the random shape generator, and strand placement in Grass Block against reference passes.
- Track the [desktop inventory](desktop-coverage.csv) separately from the mobile type count. Add typed connections, multi-output nodes and live values before increasing graph limits. Verify original desktop round trips in GameMaker.
- Provision protected signing secrets for automated release builds and retain a secure independent key backup.

Desktop-specific extensions, native plugins, scripting and GPU-dependent effects require individual feasibility checks.

## Editable effects

Track the [PixelFX curriculum, milestones and verification criteria](PIXELFX-ROADMAP.md).
