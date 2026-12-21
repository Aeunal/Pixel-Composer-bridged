# Pixel Composer Mobile

Each milestone targets a separately testable APK on the mobile branch. The desktop GameMaker project stays independent. The Android app uses an offline WebView renderer and Android's document picker. The renderer implements a subset of the desktop node concepts, with its own versioned project format. Compatibility is a goal to measure against desktop fixtures, never assumed.

| APK | Scope | Test gate |
| --- | --- | --- |
| 0.1 | Touch graph, generators, image input, filters, blending, undo, local draft, portable mobile projects and PNG output | Compose a branching graph, edit it and reopen the project offline on a phone |
| 0.2 | Larger canvases, drawing with brushes and selection, palettes, masks, transforms, more color and procedural effects, graph groups and presets | Recreate representative static desktop effects and compare exported pixels |
| 0.3 | Timeline, parameter keyframes, playback, animated sources, sprite sheets and GIF export | Reopen a timed composition and export matching frames |
| 0.4 | Desktop file adapter for supported nodes, subgraphs, variables, arrays and expressions, node coverage report and unsupported-node preservation | Round-trip a desktop fixture suite, reporting any lost behavior before writing |
| 0.5 | Profile and expand rendering, shaders, simulations, lighting and supported 3D workflows, accessibility and memory testing | Publish node-by-node, parameter and file compatibility results with device limits |

Desktop-specific extensions, native plugins, scripting and GPU-dependent effects require individual feasibility checks. The milestones are targets, not a promise of full parity. Do not overwrite desktop originals with mobile project data.
