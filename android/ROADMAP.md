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

## Remaining work after 0.7

- Compare against desktop reference images and actual desktop save files. The 0.7 pixel regression suite compares the two mobile renderers. Desktop appearance still needs separate verification.
- Profile continuous dragging, playback, memory and the native document picker on physical phones. Measure projects with multiple large images before raising resolution or node limits.
- Extend desktop adapters and add nodes in groups with regression fixtures. Keep original files and unsupported fields intact.
- Provision protected signing secrets for automated release builds and retain a secure independent key backup.

Desktop-specific extensions, native plugins, scripting and GPU-dependent effects require individual feasibility checks.
