# Pixel Composer Mobile

The Android prototype runs a local WebView editor and an independent RGBA renderer. It uses Android's document picker and declares no internet or storage permissions. Android 8 or newer and an up-to-date Android System WebView are recommended. Use 0.5 for the full mobile feature set.

## Install a test build

Sign in to GitHub, download a ZIP, extract the APK and tap it on Android. Each milestone has its own app ID and draft storage. Export an editable project before changing versions or uninstalling. Clean Actions runners create fresh debug certificates, so a rebuild of the same milestone can require uninstalling the previous build.

| APK | Source | What to try |
| --- | --- | --- |
| [0.1.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50708506091/artifacts/17399296996) | [c921e3f](https://github.com/Aeunal/Pixel-Composer-bridged/commit/c921e3f66fbff048424d31821b140993c546ddee) | Move the sun in Dusk ridge, undo, then save a PNG and project. |
| [0.2.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50708828291/artifacts/17399685871) | [0b9df02](https://github.com/Aeunal/Pixel-Composer-bridged/commit/0b9df02578a64dc229abb08adfc6402a239c687f) | Draw an image, add a mask and edit a group. |
| [0.3.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50709290294/artifacts/17399726726) | [cd14472](https://github.com/Aeunal/Pixel-Composer-bridged/commit/cd14472b3672ac613721aeb785dd830659967602) | Set two keyframes and export an animated GIF or a sprite sheet. |
| [0.4.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50709537630/artifacts/17399637245) | [3f1b5af](https://github.com/Aeunal/Pixel-Composer-bridged/commit/3f1b5af6f81e71fe96a3325b9942d48869be90b3) | Open a small desktop file, inspect the compatibility report, then export a copy. |
| [0.5.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50710571071/artifacts/17400660189) | [9faec62](https://github.com/Aeunal/Pixel-Composer-bridged/commit/9faec62d149a02025380d0a7225f3a4b7611fc0a) | Load Orbit, play it, edit the sphere and inspect render statistics. |

[SHA-256 hashes](SHA256SUMS) apply to the five linked APKs. Artifacts expire after 30 days. A push to mobile that changes android/ or the mobile workflow builds a new APK. The checked-in GameMaker project remains separate.

## Editing on a phone

- Tap the project title for files, samples, variables and performance. The app keeps one local draft. Save .pcm.json copies for separate projects. Newer files may contain nodes that older versions cannot open.
- Pinch or double-tap to zoom and drag to pan. Tap the preview's output label to isolate the selected node. Export always uses the output at project resolution.
- Swipe the node strip or tap Graph. Select a node, then tap an input in its inspector to reconnect it. Cycles are rejected. Set output chooses the final surface. Adding a node sets it as output.
- To composite, set the background as output, select the foreground and add Blend. Mask uses the same order. Change either input from its inspector. Node options include group membership, presets, duplication and deletion.
- Use Add node → Draw pixels for pen, eraser, line, filled box, eyedropper and rectangular selection. All clears the selection. Apply drawing creates an Image node. Draw on image edits its pixels.
- Tap the frame counter to open the timeline. Select a numeric parameter, enter a value and tap Set key. Repeat at a different frame. Hold disables interpolation until the next key. The FPS button changes frame count and rate. Sheet frame samples a grid on an input surface, starting with a 4 × 4 sheet.
- Under node options, Expressions accepts arithmetic such as base + 12*sin(frame*pi/12). Variables can be single numbers or lists that repeat by frame. Expressions are interpreted with a bounded grammar, without executing scripts.

## Limits and interoperability

- 35 mobile node types, 32 graph nodes, 512 × 512 pixels, 120 frames, 30 fps. Performance depends on resolution and graph complexity. Sequence export is capped at three million total pixels. Sprite sheets fill rows in a near-square grid. GIF transparency is binary. Frames with more than 255 opaque colors use a reduced palette.
- Image import resamples one frame to the canvas and embeds its RGBA pixels. The project limit is two million JSON characters. Large embedded images and retained desktop data consume this budget. Undo is limited to 40 entries and six million JSON characters per stack.
- [Desktop coverage](desktop-coverage.csv) inventories 1,141 node-related scripts in PixelComposer.yyp at d6dfb0b. Some are helpers. This is not a count of distinct editor nodes. The importer recognizes 12 desktop types and approximates their appearance. Remaining types and branches requiring unavailable inputs are omitted from the preview. If none render, the editor shows a placeholder. The mobile project retains the parsed desktop data.
- The experimental reader accepts plain JSON, zlib and PXCX containers with a supported payload. Complex files, external assets, groups, animation and scripts are not reproduced. A desktop copy writes uncompressed project JSON with supported static input changes only. It leaves original topology and unsupported fields in place. Header and thumbnail bytes are not preserved. A fixture test checks data preservation, not visual parity or acceptance by the desktop executable. Keep the original and open only trusted desktop projects.
- Built-in WebGL 2 presets have a CPU fallback. The 3D nodes render a textured primitive to a 2D surface. Arbitrary shaders, external meshes, desktop plugins, Lua and full scene editing are outside this build.

## Development

Run from the repository root with Node.js 22, JDK 17 and ANDROID_HOME pointing to Android SDK platform 35 with build tools 35.0.0.

```sh
node --test android/tests/*.test.cjs
bash android/build.sh
```

The browser suite uses playwright-core and Chrome. GitHub Actions also checks the APK signature, ZIP integrity and Android 15 launch. See [the roadmap](ROADMAP.md) for the intended scope and test gates.

## Verified checks for 0.5.0

[Actions run 50710571071](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50710571071) passed 17 automated tests and the headless Chrome interaction suite. Android 15 on an emulated Pixel 6 installed the APK, started the editor and exposed Add node and Export to UI Automator. The app process reported 44,362 KiB PSS at that instant. This is a launch snapshot and excludes other processes such as the WebView renderer. Native picker round trips, hardware-specific performance and desktop visual parity still require separate testing.
