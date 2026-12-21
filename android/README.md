# Pixel Composer Mobile

The Android editor runs offline with a bundled WebView interface and RGBA renderer. It uses Android's document picker and declares no internet or storage permissions. Use Android 8 or newer with a current Android System WebView.

## Getting started with 0.6.0

Install the signed APK alongside 0.5. In 0.5, export each project as an editable `.pcm.json` file. Open it in **Assets → Open file** in 0.6 and wait for **Saved on device**. Check the result before removing 0.5. Android keeps data separate for the earlier app IDs.

- **Canvas** opens Dusk ridge on first launch. Drag the ring to move the sun and the diamond to resize it. Tap a number for an exact value or the diamond in the inspector to animate it. Pinch or double-tap to zoom. The grid appears when each pixel spans at least four screen pixels.
- **Graph** lets you move cards, pan, pinch, use the minimap and fit the graph. Drag an output to an input, or tap the two sockets in order. Drag an output to empty space to add an effect. Tap the plus on a wire to insert an effect on that connection. The multi-select tool lets you group and move cards together.
- **Timeline** offers playback, scrubbing and keyframes. Choose a parameter, enter a value and set a key. Repeat at another frame. Hold disables interpolation until the next key. Tap the frame rate to change the duration and playback speed.
- **Assets** shows projects with thumbnails and the current composition's sources. Open a card's menu to duplicate it or recover its previous saved revision as a separate copy. The current project cannot be deleted until another project is open. Local drafts are erased if you clear app data or uninstall. Save editable copies outside the app regularly.
- **+** opens a searchable node library. Browse categories, star favorites and revisit recent additions. The list filters by compatible inputs when adding from the graph.

Drag or tap the inspector grip to collapse, open or expand it. In landscape the inspector moves to the side. Under **Project menu → Touch & pen settings**, choose left-handed controls, pressure-sensitive brush sizing or pen-only drawing and handles. Fingers still navigate the preview. Two-finger tap undoes and three-finger tap redoes. Gestures and handles can be disabled.

### Compositing

Tap the preview's output label to isolate the selected node. Adding a source or branching from an intermediate result previews it separately. Tap **Set output** to export that branch. Adding a filter to the final output advances the output to the filter. To composite, set the background as output, select the foreground and add Blend. Mask uses the same order. You can also reconnect each input in the inspector. Loops are rejected.

Use **+ → Draw pixels** for pen, eraser, line, filled box, eyedropper and rectangular selection. All clears the selection. Apply drawing creates an Image node. Draw on image edits its pixels.

Node options include naming, bypass, presets and expressions. Expressions accept arithmetic such as `base + 12*sin(frame*pi/12)`. Variables can be single numbers or lists that repeat by frame. Expressions use a bounded grammar.

## Signing and updates

The app ID from 0.6 onward is `io.github.aeunal.composer.mobile`. Updates need the same signing key and a higher version code. Keep a protected backup of the key outside Git. The original 0.6 signing certificate has this SHA-256 fingerprint.

```
E2:48:4F:1B:04:1B:A7:C6:D1:60:D5:03:78:54:08:B8:3F:87:5C:57:97:B2:C5:A4:61:83:D9:B0:79:22:07:82
```

Actions accepts `MOBILE_KEYSTORE_B64` (a base64-encoded PKCS12 keystore with one private key under alias `mobile`) and `MOBILE_STORE_PASSWORD` as repository secrets. Without them, the workflow labels the APK `-test.apk` and uses a disposable key. These test packages cannot update a signed installation. Avoid mixing the two.

For offline signing, download the matching Offline-signing artifact from a trusted workflow run, compare the unsigned file hash against the build log, and verify the JAR against the pin in `android/tests/signing.sh`. With the password in the environment and both extracted files in the working directory, run the following from the repository root.

```sh
java -cp apksig.jar android/Sign.java unsigned.bin /private/mobile.p12 Pixel-Composer-Mobile-0.6.0.apk
```

## Earlier milestones

Sign in to GitHub, download a ZIP, extract the APK and tap it on Android. These older packages each have their own app ID and storage.

| APK | Source | What to try |
| --- | --- | --- |
| [0.1.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50708506091/artifacts/17399296996) | [c921e3f](https://github.com/Aeunal/Pixel-Composer-bridged/commit/c921e3f66fbff048424d31821b140993c546ddee) | Move the sun in Dusk ridge, undo, then save a PNG and project. |
| [0.2.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50708828291/artifacts/17399685871) | [0b9df02](https://github.com/Aeunal/Pixel-Composer-bridged/commit/0b9df02578a64dc229abb08adfc6402a239c687f) | Draw an image, add a mask and edit a group. |
| [0.3.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50709290294/artifacts/17399726726) | [cd14472](https://github.com/Aeunal/Pixel-Composer-bridged/commit/cd14472b3672ac613721aeb785dd830659967602) | Set two keyframes and export an animated GIF or a sprite sheet. |
| [0.4.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50709537630/artifacts/17399637245) | [3f1b5af](https://github.com/Aeunal/Pixel-Composer-bridged/commit/3f1b5af6f81e71fe96a3325b9942d48869be90b3) | Open a small desktop file, inspect the compatibility report, then export a copy. |
| [0.5.0](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50710571071/artifacts/17400660189) | [9faec62](https://github.com/Aeunal/Pixel-Composer-bridged/commit/9faec62d149a02025380d0a7225f3a4b7611fc0a) | Load Orbit, play it, edit the sphere and inspect render statistics. |

[SHA-256 hashes](SHA256SUMS) apply to the five linked APKs. Artifacts expire after 30 days. A push to mobile that changes android/ or the mobile workflow builds a new APK. The checked-in GameMaker project remains separate.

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

The session model in `assets/session.js` manages edits and history. `assets/execution.js` samples motion and owns separate evaluation caches for preview and export. `assets/vault.js` stores project data, a previous revision and thumbnail metadata in one IndexedDB transaction. UI bindings remain in the editor, studio, graph and projects scripts.

Run `node android/tests/benchmark.cjs benchmark.json` to compare cold, cached and edited Dusk ridge frames at 128, 256 and 512 pixels square. The benchmark checks cache reuse and pixel equality against a fresh render. Actions includes the results and UI screenshots in the UI-checks artifact. These CPU timings describe the runner. Device measurements require separate profiling.

The two browser suites use playwright-core and Chrome. GitHub Actions also checks the APK signature, ZIP integrity and Android 15 launch. See [the roadmap](ROADMAP.md) for the intended scope and test gates.

## Verified checks for 0.6.0

[Actions run 50755058959](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50755058959) at [4fd9fea](https://github.com/Aeunal/Pixel-Composer-bridged/commit/4fd9fea29096099d99e59374e3807a1b1dd30d8a) passed all 20 unit tests and both Chrome suites. An Android 15 Pixel 6 emulator added a solid color to Dusk ridge, stopped the app, upgraded from build 6014 to 6015 and reopened the 11-node draft. These packages were compiled from the same source and signed with the same temporary test key. The [UI checks and benchmarks](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50755058959/artifacts/17418565169) and [emulator screenshot](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50755058959/artifacts/17417678519) expire after seven days.

The separately signed 0.6.0 APK uses the aligned output from that run. Its v2 and v3 signatures were verified and all 17 package entries matched the test build byte for byte. The [0.6.0 checksum](SHA256SUMS) identifies this offline-signed file. The test APK has a different hash and certificate. Stylus testing used simulated pen events in Chrome. Physical S Pen behavior and native file picker flows remain device checks.

## Verified checks for 0.5.0

[Actions run 50710571071](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50710571071) passed 17 automated tests and the headless Chrome interaction suite. Android 15 on an emulated Pixel 6 installed the APK, started the editor and exposed Add node and Export to UI Automator. The app process reported 44,362 KiB PSS at that instant. This is a launch snapshot and excludes other processes such as the WebView renderer. Native picker round trips, hardware-specific performance and desktop visual parity still require separate testing.
