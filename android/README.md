# Pixel Composer Mobile

The Android editor runs offline with a bundled WebView interface and RGBA renderer. It uses Android's document picker without broad storage permissions. The INTERNET permission supports the optional [project assistant](ASSISTANT.md). Editing, saving, exporting and browsing the guide work offline. Use Android 8 or newer with a current Android System WebView.

## Composer Preview 0.69.0

Particle formulas can use rngTrials to reproduce conditional random draws, including a second trial per simulation step. An unsuccessful trial consumes one draw and a successful trial skips the specified additional draws. Use a negative second probability to disable that trial.

New Laser Bolt, Energy Disc, Bullet Tracer and Sunburst graphs use editable [fields compiled from PixelFX shaders](migration/translator/README.md). Existing saved graphs retain their formulas.

Open [Halo](examples/Halo.pcm.json) in PixelFX and choose Effect → Open effect only to edit the ring, glint and dust in a slideshow. The player template retains its live pose reaction.

[Water Jet](examples/Water-Jet.pcm.json), [Bubbles](examples/Bubbles.pcm.json) and [Ricochet](examples/Ricochet.pcm.json) now open as editable graphs. Adjust the jet length, bubble shafts or impact dust independently.

[Rocket](examples/Rocket.pcm.json) exposes speed, seed and four palettes. Edit the hull, markings, fire, sparks and smoke in separate nodes.

[Cannonball](examples/Cannonball.pcm.json) has editable launch velocity, smoke spacing, ball shading and light. The Distance emission node places particles along the flight, including between preview frames.

[Plasma shot](examples/Plasma-shot.pcm.json) has a merging droplet field and independent light passes. Enable World particles in a slideshow to leave droplets behind as the head moves.

Open Rocket Launcher in Templates and select **1 · Shotgun blast** to edit the flash, shell and smoke independently from the rocket and explosion.

[SMG burst](examples/SMG-burst.pcm.json) uses a repeating one-second graph. Change the seed, Muzzle height, flame, brass and smoke colors in Graph inputs. The rounds variable controls the number of shots in a loop.

[Shotgun blast](examples/Shotgun-blast.pcm.json) adds a delayed tumbling shell, ten pellet trails, a three-stage flash and 32 smoke particles. Select a particle emitter to inspect its Step clock.

[Pistol shot](examples/Pistol-shot.pcm.json) exposes Muzzle height, seed and three color ramps. Its smoke, cartridge, flame and lights can be edited independently on devices supporting 41 nodes.

In Pistol Shots, edit the three flashes, three tracers and three impacts independently. Arrow Shot also has an editable arrow and impact. Change the travel curve in the graph or draw a new path in the slideshow.

Open [Arrow Shot or Pistol Shots](STAGE-TEMPLATES.md#impact-timing) in Templates. Each Hit Spark has an independent graph with its original impact pauses and camera shake.

[Parry](examples/Parry.pcm.json) exposes the two blade edges, expanding arcs, three-pass flash, sparks and rising stars. Adjust the **Clash height** slider on its slideshow layer.

[Hit Spark](examples/Hit-Spark.pcm.json) fits 32 nodes. Change **Hit aim** or **Strike height** in Graph inputs. Use [Floor collision](PARTICLES.md#floor-collision) to make the chips skid or bounce.

[Drip](examples/Drip.pcm.json) adds the **Show stone** switch and **Drop height** slider to Graph inputs on its front layer. Each pass fits the 32-node budget separately. The combined example needs 39 nodes.

[Ripples](examples/Ripples.pcm.json) adds editable water shading and a [Parametric plot](PARTICLES.md#parametric-plot) for tracing curves with individual pixels and light.

Ten pickup effects now have editable graphs for the supported settings. Chest Open still uses the original renderer. Try [Loot Beam](examples/Loot-Beam.pcm.json) and select **Elliptical bands** to change the ripples in front of or behind the sword.

[Crystal Shard](examples/Crystal-Shard.pcm.json) exposes editable cutting planes and fracture segments. See [Cutting planes and projected paths](FIELDS.md#cutting-planes-and-projected-paths).

[Power Star](examples/Power-Star.pcm.json) and [Potion](examples/Potion.pcm.json) are now editable, from their floor shadows to their light and particle passes.

Try [Eclipse](examples/Eclipse.pcm.json). Edit **Curved pearl streamers** for the sky and lower the **Light mask** strength to let the glow shine through the moon.

Open [Sunburst](examples/Sunburst.pcm.json) or [Key Glint](examples/Key-Glint.pcm.json) in Templates. Select an effect layer and choose **Graph inputs** to change the original colors or numeric inputs. **Open graph** also lets you edit the individual nodes.

**Keep the signed 0.23.1 installation in place.** Composer Preview uses `io.github.aeunal.composer.preview`, a separate application ID and signing identity. The original release key was unavailable. The companion has its own projects, local chats and model connection. To move a draft, use **Export → Save editable project (.pcm.json)** in Mobile 0.23.1, then **Assets → Open file** in Preview. Keep editable backups. The disposable test APKs from Actions have a different signer from the privately signed companion.

### Projectile editing

Try [Bullet Tracer](examples/Bullet-Tracer.pcm.json) to shape the trail with traceLength, change spark drift with traceSpeed or select **Merge smoke and light crowns** to modify the plume.

Open [Arrow](examples/Arrow.pcm.json), select **Fluttering feathers** and choose **Edit pixel stamp**. Paint a pose and apply it, then preview the seeded motion. [Energy Disc](examples/Energy-Disc.pcm.json) exposes the rim radius, tooth count and speed as graph inputs. Both are also available in Templates.

### Native slideshow scenes

Try [Collect Burst](examples/Collect-Burst.pcm.json) for independent particle motion or [Impact Frame](examples/Impact-Frame.pcm.json) for animated radial lines. Each of the eight supported templates opens with graph layers for its scenery and individual passes. Saved graph-only shows open without loading the PixelFX player. Use **Open original** for the reference or **Open graph** for a local edit.

### Editable pickups

In **Assets**, try [XP Orb](examples/XP-Orb.pcm.json), [Gem Spin](examples/Gem-Spin.pcm.json) and [Heart Pickup](examples/Heart-Pickup.pcm.json). In a template you can change either pass independently. To change the entire pickup, use its complete graph example. See [verified recipes](FX-REVIEW.md#verified-recipes) for controls and comparison coverage.

### Edit a slideshow layer

[Build 88](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52867189793) passed the editor, desktop shader, phone layout and Android 15 launch checks. The separately signed Preview APK uses the same certificate as 0.39.0. See [checksums](SHA256SUMS).

Open [Tidal Treasure](examples/Tidal-Treasure.pcm.json) and select one coin. Tap **Open graph**, edit its face and choose **Apply to layer**. The other coin and both shadows are independent. Undo restores the previous snapshot. **Back to slideshow** leaves the layer unchanged. See [layer sources](STAGE-TEMPLATES.md#open-a-layer-source) for desktop graphs and older PixelFX projects.

The [editable examples](FX-REVIEW.md#verified-recipes) include Laser Bolt, Whirlpool and Coin Spin. PixelFX supplies individual effects. Slideshow templates combine independently timed layers. Both use the same graph recipes for supported settings.

### Curved trails

In a slideshow, select a graph or a separate effect layer. In **Path** or an active **Flight**, change **Path response** to **Face travel** for a solid projectile or **Bend trail** for a moving plume. Try the [pen stroke](examples/Pen-Fireball.pcm.json) and [guided flight](examples/Curved-Flight.pcm.json) projects. The [trail guide](STAGE-TEMPLATES.md#turn-and-bend-trails) covers pressure, tail memory and recording over a flight.

### Layered PixelFX and flights

Open **Assets → PixelFX templates** for a complete slideshow or use **Layers → PixelFX** to insert only the effect into an existing project. **Depth** controls layer and limb offsets. **Flight** sends a layer between two named points. See the [template guide](STAGE-TEMPLATES.md) for the [staff and fireball](examples/Astral-Flight.pcm.json) and [depth orbit](examples/Depth-Orbit.pcm.json) examples, controls, verification and limitations.

### Compare an editable graph with PixelFX

Open **Assets → Compare PixelFX**, choose **Laser bolt**, then **Open editable copy**. Reopen the comparison and tap **Check all frames**. Inspect the original, current graph and difference for color, light, alpha and final output. Tap a failing pass to jump to its worst frame. Chat can also search the audit and compare a staged edit locally. The [comparison guide](FX-REVIEW.md) explains what has been verified, how to interpret the measurements and how to regenerate the coverage inventory.

### Motion paths and world trails

Open [Comet Pen](examples/Comet-Pen.pcm.json) in **Assets → Open file**, select **Path → Redraw** and draw in the preview. Compare **World particles** and **World trail** on the same stroke. [Hand Trail](examples/Hand-Trail.pcm.json) follows a character joint. [Recording paths](PATHS.md) covers pressure, smoothing, replay, brush settings, attachments and export.

### Particle graphs and attack previews

Open **Assets → Laser Bolt · Particle graph → Inspect particles** to track a moving dash or spark. Try [Attack Lab](examples/Attack-Lab.pcm.json) via **Assets → Open file**, select the Storm Hand layer and tune **Graph inputs** while it follows the character's near hand. See [Particle graphs](PARTICLES.md) for the editable projects, rule examples, timing and limitations.

### Additive light

Open **Assets → Laser Bolt · Light study → Inspect light** to compare base color, emitted light and the final result at a selected frame or pixel. **3D & light** includes radial, segment and ring sources and an adjustable Light pass. The [lighting guide](LIGHTING.md) covers controls, chat, export and the Orbital Lights example.

### Math fields and reusable graphs

Open **Assets → Laser Bolt · Body study** to inspect the animated shade pass. Try **Edit field** to preview formulas and tap pixels for intermediate values. **Graph → Master → Reuse subgraph** creates an independently editable copy with remapped ports. See the [field guide](FIELDS.md) for formulas, AI operations, examples and device limits.

### Pixel geometry and attachment points

Use **Pixel line** or **Pixel shape** in Geometry for exact integer coordinates. Set a named point through **Project settings → Attachment points** or tell chat to place Origin at a specific pixel. In a slideshow, open **Transform** to select a pivot or follow another layer’s named point or animated joint. See [placement and examples](STAGES.md#pivots-and-attachments) and the [editable effects milestones](PIXELFX-ROADMAP.md).

### Slideshows and PixelFX

Open **Assets → Master slideshow** for a separate layer timeline. Sequence or overlap graph snapshots, effects and styled captions. Save a transparent sprite sheet, GIF, still, editable project or WebVTT cues. **Assets → Examples → PixelFX** opens 244 effects across 21 categories. Filter by **With rig** to edit poses in 73 performed actions. See [the stage guide](STAGES.md) for timing, controls, attribution and limits.

The activity log now treats a single diagnostic sentence as one line. Previously the loop checker’s “Compare…” appeared as four single-letter hints.

### Start with chat or Canvas

Install the signed Preview APK over Preview 0.38.0. Keep the existing installation in place. The bottom bar contains **Graph**, **Canvas**, **Chat**, **Timeline** and **Settings**. Tap the project title for **Assets** and **Settings → Export** for output formats. The top-bar plus adds nodes while editing.

Chat uses the space below the project title. Tap the pencil to edit on Canvas. Pinch and pan the pixel preview during playback, tap the zoom percentage to fit, and use the repeat icon to switch looping on or off. Viewport zoom is disabled in Android's WebView. Artwork and graph controls handle their own gestures.

Use the history icon for conversations and the guide. The sliders icon opens Chat settings. Edit permission, automatic previews, draft frame access and reference sharing persist per project. The paperclip attaches photos, images or text to an individual message. See the [assistant guide](ASSISTANT.md) for limits, data sharing and the one-shot animation example.

### Resume a conversation

The message field clears on send. On a failed request, **Solve** sends the original goal and failure details for a fresh attempt. On a failed plan step, expand the plan and use **Solve** there. The assistant can retrieve the original goal and the current session’s earlier messages, retry transient errors and correct failed steps on a draft before committing. Check the receipt for actual changes and the model notes for pending work.

### Check animation

Ask “Compare frames 23 and 0 on the final output” or “Check the loop on node 3 and report the biggest jump.” The model can also compare two nodes at the same frame or at different frames. The device measures the full-resolution draft and returns numbers with image sharing off. To share a visual sequence, turn on **Share draft frames**. Long sequences use a grid. [How to read the measurements](ASSISTANT.md#check-an-animation).

### Plan, watch and revise

**Plan before edits** lets you review the assistant’s proposed tasks before choosing **Start**. Watch **Follow AI** or switch to **Free view**. Stop work before editing manually. The assistant can finish an analysis or redundant step with a short explanation and no edit. Expand the checklist to restore a step, or reopen a previous decision and continue from a new choice. Chat settings include optional recommended answers while away. [Plan controls, notifications, palettes and limits](ASSISTANT.md#plan-a-project).

### Tune an effect together

With **Allow edits** enabled, ask “Give me live controls for the sun size and shape, then let me adjust the sky texture.” Each card can contain up to six fields. Play or scrub the animation while tuning. Changes stay local until you choose **Commit** or **Commit & continue**. The latter sends your confirmed settings in a follow-up and lets the assistant offer another decision. **Discard** cancels the entire step, including staged changes. [See how live controls work](ASSISTANT.md#tune-a-decision-in-chat).

### Explore and verify an effect

Search **Guide** or **Add node** by subject. The guide lists related nodes and shows which nodes follow them in mapped example graphs. Open a numeric control and tap **Compare values** to preview the layer at several settings without changing it. Check the hint on the exact layer. For example, Perlin can use pixel spacing or a desktop lattice count, which move in opposite directions.

**Activity** shows tool results as they arrive. **Compare frames** shows local before and after images for the latest edit in the open chat. If the assistant reaches its call budget with a valid draft, review the step before applying it. See [assistant controls and limits](ASSISTANT.md).

### Tune one layer

Choose **Original inputs** on a layer imported from PXC. Browse sections from the desktop layout or search for a parameter. **Show layer** isolates the selected layer in the draft preview. Tap the preview to enlarge it. Changes run after a short pause, using a separate worker with a 256-pixel preview limit. **Apply** commits the draft. Closing the sheet cancels it. **Graph and export** includes metadata, a link to the full graph, inactive fields where available and copy/export options. **Desktop settings** edits renderer-specific details such as individual colors, opacity and gradient stop positions. Some mobile-only controls require the editable mobile file to preserve their values.

Desktop descriptors cover the 35,704 populated input instances in the bundled library. The release checks each instance for a label and kind, including custom group inputs. A descriptor can still require a fallback editor. A read during import can use only part of the value. Scripts, some dynamic settings, custom widgets, simulation state and many rendering nodes remain unsupported. In the [coverage report](desktop-coverage.csv) 749 definitions still have graph-only status. Of the 985 entries, three are legacy constructors. There are 897 mapped surface layers among 2,210 bundled node instances. This denominator also includes tutorial annotations, routing and value nodes.

Combine RGB and Combine HSV use optional color-channel connections under **Surface maps**. Sampled greyscale is mean RGB times opacity. An absent alpha input defaults to opaque. The RGB mode can instead extract the respective straight RGBA component. HSV also supports HSL conversion. Array inputs support direct Array nodes. Changes to array wiring have to be made in the source graph to survive PXC export. Fourteen extra data node types support bounded static evaluation. Animated arrays and dynamic expressions can still need the desktop runtime.

### Verification

[Build 86](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52820753529) uses [5f90824](https://github.com/Aeunal/Pixel-Composer-bridged/commit/5f90824b46a3e87cd5a6603a97de97d567ef3ff0). All 209 tests passed. All 59 desktop GL fixtures matched exactly. Android 15 preserved the 11-node upgrade fixture, exported a decodable 24-frame GIF through Settings, opened native model settings and ran Mobile and Preview side by side.

The phone tests exercised trail orientation, replacing a flight with a stroke, restoring the guided shot, template opening, guided flight, depth keys, effect-only insertion and undo. They also covered reference filtering, full timeline checks, difference views, mismatched layers, frame navigation and opening an editable copy. The packaged reference reader matched the first frame of each of 244 original effects. The phone layout test also covered zoomed recording, interruption, guide isolation and editable export. GIF timing preserves the total duration within half a centisecond. The phone layout test also exercised particle inspection, rule validation, clip variables, paint settings, undo and reload. The signed renderer matched the full Laser Bolt on 180 samples, including base color, illumination and final RGBA. The light inspector and graph clip composition passed the phone layout test. The signed renderer matched 180 isolated Laser Bolt shade, glint and lighting samples. The phone layout test also exercised a reusable group, a field probe, validation, apply and undo. The signed renderer matched all 60 isolated shader frames at four lengths. Read the [PixelFX milestone notes](PIXELFX-ROADMAP.md) for scope and remaining layers.

The slideshow phone layout test verified graph point creation, hand attachments, scrubbing, rig editing, layer order, captions, persistence, WebVTT, animated GIF and reimport. An additional release check compared 976 RGBA samples with the upstream PixelFX checkout at matching native sizes and pose initialization. Four frames per effect matched, including camera shake offsets where applicable. This does not measure every frame, preview scaling, arbitrary parameter combinations or playback speed.

The frame tests compare layer outputs, verify visible differences with transparency and check every transition including wrap. They also cover a full 24-frame request followed by another preview, recovery after six invalid frame calls and refusal to mark a failed write as a no-op. The phone layout test requests two consecutive grids, reads the measured wrap and closes two explained steps without changing the document. In a separate 120-frame Orbit run, all 120 transition scores and 49 layer pairs from the signed package matched a fresh uncached CPU render.

The planning test uses simulated model calls. It verifies approval and revisions, the editor lock, palette choices, RGB synchronization, custom text, failed-step gating, stop and continue, automatic selection, checkpoint restore and reload. A separate offline Android 15 test runs the production foreground service and decision timer in a test-only application. It checks that the callback is ineligible initially, eligible after more than a minute in the background with a posted notification, and ineligible on return. No live model, provider connection or user credentials are used in this check.

The live control test stages two keyframes for the sun in Dusk ridge. It checks a numeric field, slider, reset and shape choice, plays and scrubs the animation, and compares the displayed RGBA values to a direct render at frame 12. It hands off the confirmed radius to a second simulated turn, switches Dither off and back on, commits a new strength, checks undo, discards a separate draft and verifies the saved project after reload. The signed package passed 85 assistant, animation and stage tests. The control schema check constructed descriptors for 576 integer fields, 68 choices and 138 colors, plus 128 effect switches. These counts cover the mobile registry and do not establish desktop parity.

The node index counts mapped connections in 115 bundled examples across 117 mapped types. To verify the generated data after packing the archive, run `node android/tests/usage.cjs --check` at repository root. To refresh it, omit `--check`. The catalog includes 16 hand-written techniques. Search ranks local keywords. Suggestions require checking the live graph.

Renderer tests count crossings between land and water in a greyscale noise field with a threshold. Increasing pixel spacing from 4 to 24 reduces crossings, while increasing direct lattice count from 4 to 24 increases them. Simulated tool calls check that the agent receives the right hint, retains the goal and draft through compaction and can stop a repeated call sequence. Browser tests compare frames, sweep a radius, inspect activity and explicitly apply and undo a paused draft.

The Orbit tests simulate a failed follow-up and repair a later tool call without repeating an earlier operation. A browser test holds a request open, checks the empty input and saved prompt, then returns HTTP 401. After reload, **Solve** resends the original goal with the HTTP failure in context. Stop ends the pending turn.

The browser tests sent an image and text to a simulated model, verified an edit receipt and undo, and checked preferences across relaunch. The preview kept its zoom and position during playback while the page scale stayed at 1. The tests also exercised sessions, the offline guide, a reduced viewport and stopping on the final frame. A live Qwen deployment, physical camera capture and on-device keyboard interaction remain unverified.

The signed Preview APK uses the 0.38.0 Preview certificate and retained all 335 payload entries from CI. The two Android packages use separate private photo providers. Neither requests a camera or storage permission. Its registry contained 782 parameters across 192 mobile types. Endpoint and midpoint sampling passed for all 714 keyable parameters, including 138 colors. The 68 choices remain static. This checks interpolation and schema agreement. It does not guarantee that every imported desktop setting drives an identical render.

The packaged example browser could inspect 115 examples. CPU renders reproduced the 0.23.1 sample frames, the separate Box particle camera output and all 70 Hex Hole output and camera frames. At frame 24, removing the plane changed 186 pixels. These are regression checks against the accepted mobile outputs. The sample set has limited desktop references.

[Preview certificate fingerprint](preview-cert.sha256) and [APK checksums](SHA256SUMS) identify the separately signed delivery. Keep the same private Preview signer for future in-place Preview updates and check the fingerprint against the previous APK. Neither a private key nor a password belongs in this repository. The existing [Mobile certificate](release-cert.sha256) and release checks remain unchanged.

## Updating to 0.23.1

A startup probe renders an opaque color and blends an uploaded RGBA pattern. A failed GPU readback switches that worker to CPU rendering. The Android upgrade test checks the actual displayed sky and the thumbnail of a disconnected solid. The catalog also reads repeated Composite, Camera, Normal Light and Path fields and the second gradient map socket.

Back up editable projects first. Install the release-signed APK over the previous signed release. The disposable Actions test APK uses a different key. Do not uninstall to resolve a signature conflict. Uninstalling removes local drafts.

### Inspector and rendering

Open **Original inputs** on an imported layer. **Show inactive settings** reveals controls hidden by a recognized desktop condition. Changing a projection switches between FOV, orthographic scale and custom matrix. Linked, global and animated conditions stay accessible. The numeric box permits values beyond the slider travel. Reset restores a literal desktop constructor default when available. The inspector includes bit switches, range pairs, palette colors and gradient stops. Choose **Apply to this project** to update the render graph, or open a copy for topology changes.

The catalog builds deterministically from the matching GML files, including inherited PB Draw settings, generated map and curve ports, Active and mask modifiers. A detected input is not a guarantee of rendering support. Some icon-only menus use numbered labels. Conditions that depend on runtime code, custom widgets, dynamic lists, curves and scripts can still need the structured editor or desktop runtime.

The common effect socket table in registry.js covers 68 desktop types. Where applicable, it routes active state, per-channel writes, mask, mix, invert and feather. **Surface maps** can connect or disconnect an effect mask. Mask feather uses the mobile Gaussian filter and is approximate. Invert can include alpha. Greyscale and BW use brightness and contrast. Grey Alpha uses its replacement, color alpha, curve and invert inputs. The gradient renderer preserves intermediate stops up to 128 and samples non-default interpolation modes through a 256-entry table. The main mobile inspector still exposes six handles. Use Original inputs for individual stops.

Visible Canvas cards now follow animation frames. The playback cache accounts for the visible tiles in its existing byte allowance. Scrolling to an uncached card requests a render. The final output and layer tiles for a cached frame stay together. Only visible cards and a neighbor on each side are requested in addition to the output and selection.

### Reproducing the checks

From the repository root, run `python3 android/pack.py android/assets/archive.js`, `node --test android/tests/*.test.cjs` and `python3 android/tests/shader-check.py`. Set `PXC_INPUT_REPORT` to a CSV path when running `node android/tests/coverage.cjs` for the per-input import audit. A read can represent partial use. The reference for each bundled sample is a single saved cover. Multiple animation frames can be compared against earlier mobile releases, but the covers do not establish temporal parity. Smoke Explosion has a sheet as its cover and is excluded from the cover error average.

### Verified release

[Build 58](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52260089247) at [e2bda2c](https://github.com/Aeunal/Pixel-Composer-bridged/commit/e2bda2cc2dbab28108ee28db9b32d8c9fc85b574) passed 124 tests and 59 byte-exact shader checks. The Android 15 emulator retained the 11-node draft across the test upgrade from 0.22.0 and showed both the landscape and the unselected solid thumbnail. The release APK uses the same signing certificate as the signed 0.22.0 package. See [SHA256SUMS](SHA256SUMS) for the file digest.

The packaged CPU renderer reproduced the sampled 0.22.0 pixels for all 15 projects and the camera and output for all 70 Sci-Fi Hex Hole frames. The CW plane changed 186 camera pixels at frames 24 and 48. The project scales it to zero at frame 49. Frame 57 retained a mean absolute error of 13.57 against the saved desktop cover.

The desktop catalog contains 8,561 static descriptors including 837 menus or toggle groups, 1,094 slider ranges, 5,737 literal defaults and 496 conditional fields. Descriptors cover 35,153 of 35,704 populated inputs in 115 projects. Rendering support is narrower. The archive test reports 895 mapped node instances out of 2,210. Pixel probes confirmed mask and mix behavior on 50 effects and channel switches on 39 of them.

## 0.22.0 baseline

[Build 56](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52168056348) at 9682101 passed 119 tests. The signed package matches the 0.21.0 release certificate. CW culling keeps the rotated plane visible. The sample uses PXC file positions Camera 2, Plane 16 and Scene 18. Frame 57 scored 13.57 against the saved cover. The following sections record earlier releases.

## Updating to 0.21.0

If you installed the signed 0.6.0, 0.7.0, 0.7.5, 0.8.0, 0.9.0, 0.10.0, 0.11.0, 0.12.0, 0.13.0, 0.14.0, 0.15.0, 0.16.0, 0.17.0, 0.18.0, 0.19.0 or 0.20.0 APK, install the signed 0.21.0 APK over it. Keep the old installation in place while updating. A normal Android update preserves its local data. Export an editable backup before updating. If Android reports a signature conflict, check which APK you installed before removing anything. Uninstalling erases local drafts.

Open a project and use **Settings → Render statistics**. On a current Android WebView the panel should show **Background renderer**, evaluation time, changed previews, transfer size and cached surface memory. Older WebViews can fall back to compatibility mode. Use **Cancel export** or close the progress sheet to stop a GIF, PNG or sprite sheet export.

Choose **Profile this device** in Render statistics. The editor times five edits after two warm-ups at each of three sizes in a separate copy of Dusk ridge. It uses the largest tested size whose median delivery time was at most 33 ms, with a floor of 128 px and a ceiling based on the device memory class. This setting lasts until the editor restarts. The editor can reduce it further for heavy projects. A draft label appears when the preview is smaller than the artwork. Release the control or stop playback to see the full result. Exports always use the project's original dimensions.

## Moving from 0.5 or earlier

Install the signed APK alongside 0.5. In 0.5, export each project as an editable `.pcm.json` file. Open it in **Assets → Open file** in 0.21.0 and wait for **Saved on device**. Check the result before removing 0.5. Android keeps data separate for the earlier app IDs.

## Testing the renderer in 0.21.0

Open a new copy of each bundled project. Saved drafts keep their original graph. The numbers here are one-based PXC file positions, available in **Graph → PXC**.

- **Sci-fi Hex Hole** connects Override Channel 11 → Material 4 → Cylinder 1 and Draw Shape 17 → Plane 16. Both meshes feed Scene 18 and Camera 2. The tunnel leads to Threshold 28, then Outline 15 and Posterize 29. Posterize reads the second socket of the same Outline. Change the material UV scale or inspect camera normals and depth. Geometry is projected into a shared depth buffer. Mesh previews do not feed the camera as flat images.
- **Box Explode 3D** exposes Cube 2 → Particle 1 → Cameras 3 and 12. The normal pass follows the color camera. Change the cube size, inspect the highlight mask and test **Use particle camera** for slot reuse, gravity, path motion and ground response. The faster projection remains the default because the simulated view has a larger error against the saved cover. Camera edits can activate the simulated path.
- **Smoke Explosion** exposes Domain 2 → Add 4 → Render 3 → Threshold 5 → Cache Array 7 → Particle 6. **Saved** plays the serialized textures. Select **Live** at the cache before adjusting upstream controls. The source uses an opaque gradient and an alpha-only threshold, so changing that cutoff alone has no visible effect. Try **Transparent gradient** to make density affect alpha. The feedback input reads the previous adjusted result. Particle blend choices are bounded on evaluation. The original out-of-range index survives an untouched PXC copy.
- **Performance**. Split a graph across an RGBA output after projecting the scene. Keep all mesh and scene connections together, along with both ends of a feedback loop. The renderer bounds uncompressed frame arrays to 512 KiB per decode batch. It reuses particle instances across views. Larger, unsupported or malformed frame arrays can fall back to live evaluation.
- **Scope**. The richer graphs still need enough node capacity. The low memory tier has 32 nodes. Materials, camera matrices, particle mesh types, fluid dynamics and desktop graph export have limits. Use a mobile backup for arbitrary rewiring. Original inputs in the source view can include controls that the mobile renderer does not evaluate yet.

## Testing the renderer in 0.20.0

Open a fresh bundled example to test the importer. Back up edited projects first. Existing drafts retain their saved render settings.

- **Graph → PXC** shows the source wiring. Search by name or file number. Tap a cable label to follow a connection, including named tunnels. Open **Inputs and settings** for source attributes. The editable render graph still combines some source stages. Source visibility does not guarantee that every option affects rendering.
- **Sci-fi Hex Hole** connects the cylinder and plane through Scene and Camera. Follow the tunnel into Threshold and check the Outline only socket feeding Posterize. That socket now follows the parent Outline settings. The camera is a specialized renderer. Wall lighting, depth and history still need native frame references.
- **Box Explode 3D** has a Cube input on the source Particle node. Check vertical gravity, ground rebound and size over life in the default preview. Try the optional particle camera separately for motion and normals. A manual path is a mobile control. It does not recreate a desktop path object.
- **Ornate circle** scales chromatic displacement with the playback preview. In Region Fill → Desktop settings, switch Legacy region colors to compare the two upstream seed formulas. Both now use byte-rounded region coordinates. The formulas chose different entries in 17 of the 19 test regions. For **Smoke Explosion**, compare alpha and brightness thresholds. With an opaque gradient, changing the alpha cutoff can leave the whole image selected. The import keeps a density mask. Four late sheet cells remain empty.
- **Graph → Node settings** contains Cache output, Process for nodes with inputs, Add junction and Split after this output. Select a junction to see dashed links. Drag nodes to adjust placement. Timeline playback continues across the main workspace tabs. Modal sheets and backgrounding can pause it.
- **Graph → Master** shows subprojects and external RGBA connections. Split a selection in Graph or split after a surface. Keep a 3D scene together until the camera outputs pixels. Tap a card to edit its graph, then Back to return. Compile a frame or timeline from Master. Temporary output memory is limited to the smaller of half the cache budget and the asset budget. Edits clear compiled frames. Missing inputs and history effects can request live evaluation.
- The master and subprojects share one mobile document and its limits. Splits are manual. Use editable mobile backups for partitions, new nodes, animation edits and mobile-only controls. The desktop patcher preserves source data and supports selected static fields and surface connections. Reopening arbitrary changes in the desktop app is unverified.

## Testing the renderer in 0.19.0

Reopen a bundled example to import the new settings. Existing mobile projects retain their saved settings. Inspect the inputs at the nodes below before adjusting the final composite.

- **Smoke Explosion** now uses the axial velocity mask and the buffer bound before the smoke update. Check density 3, the two thresholds and the cached sprite at 6. The brightness and alpha thresholds have independent smoothing, inversion, map and channel controls. The last four requested sheet slots are still blank.
- **Ornate circle** uses directional FXAA with rounded linear sampling at 27. At Region Fill 26 the legacy expansion flag is available as **Expand by pixels**. Set it to 1 to reproduce the source flag. It stays at zero by default because the extra border raises cover error to 5.34. The change is amplified by lookup 29 and blend 31. The palette path is implemented. Full map-based fill modes remain open.
- **Sci-fi Hex Hole** preserves fractional animated gradient centers. Inspect gradient 10 at frame 57, then compare the wall projection at 2 and bloom at 19. The dark opening at frame 24 remains unresolved.
- **Grass Block** replays the animated force through anchored strand points at 3. The effect of the force peaks at frame 13 in this example. Curl, grooming and detached forces are incomplete.
- **Box Explode 3D** retains its default preview and highlight mask. To inspect the alternate vertex and normal transforms, enable **Use particle camera** and **Desktop particle transforms**. The camera uses the desktop random sequence on new imports. The additional transform remains optional because it increases error against the cover.

## Testing the renderer in 0.18.0

Reopen a bundled example or import its original graph. Saved mobile drafts retain their previous nodes and settings. Use **Desktop settings** on the imported nodes to inspect compatibility options.

- **Smoke Explosion** uses a bounded density solver for the imported single-brush domain. Check the grid, velocity expansion, density alpha, advection and particle playback settings. The emitter samples its input by particle age. The desktop sheet operation is still partial.
- **Ornate circle** uses the legacy seed calculation for region fill with a boolean expand port. Inspect the cyan dots at node 26 before mirroring.
- **Sci-fi Hex Hole** accepts off-canvas gradient centers. Inspect the material alpha over frames 48–67. The plane supports a winding switch, axis, alpha cutoff and two-sided drawing.
- **Grass Block** uses the final unshifted gradient stop on older strand tips. Inspect node 3 before compositing.
- **Box Explode 3D** uses a separate overhead particle view for the shadow. Fast preview and the optional camera both feed the highlight mask. The camera remains opt-in.

## Testing the renderer in 0.17.0

Existing mobile projects retain their stored renderer settings. Reopen the original desktop graph or a bundled example to use the new defaults. Saving a separate mobile copy keeps the old project available.

- **Random Shape Processor** uses the desktop random sequence for both Draw Random Shape and Recursive Subdivision. In Desktop settings, switch the sequence to test another runner. The two layers have independent seeds. With seed 755153 at 64 × 64, Android draws one rounded rectangle and two triangles before mirroring and cutting. Seed 156600 controls the split positions in the other branch.
- **Tree** uses the desktop sequence for seeded path scatter. Edit path range, scale, scatter distance, offsets and opacity in Desktop settings. Inspect the foliage at node 23 before the trunk and falling leaves are composited.
- **Grass Block** selects a mesh triangle using an integer draw and reseeds the barycentric coordinates. Strand controls include variable width, both gradient shifts and optional child strands. The mesh geometry and simulated forces remain approximations.
- **Box Explode 3D** keeps fast preview as its default. Camera simulation supports billboard orientation and approximate blending. It generates the normals used by the highlight mask. The projection, transparency, particle placement and lighting still differ from desktop. The camera, image scatter and ellipse emitters retain their legacy sequence by default until their full spawn order is verified.

### Connections and original settings

In the inspector, **Surface maps** can connect or disconnect compatible layers. Draw Random Shape accepts UV coordinates. Perlin accepts UV, mask, scale, frequency and amplitude maps. Displace accepts UV, mask, strength, midpoint and a separate second axis map. In vector mode the second map controls Y. In angle mode it controls distance. The renderer includes these dependencies in cycle checks, preview invalidation and memory limits. UV sampling uses red for U and inverted green for V. The CPU implementation uses nearest sampling, including when a shape has already been supersampled.

**Original inputs** opens the desktop node in a detached copy. Small values have direct controls. Expand other entries to edit structured JSON, such as gradients, curves, node attributes, keyframes and connections. Use the original project IDs in connection records. **Open edited copy** rebuilds the mobile graph. Keep a mobile save to retain mobile-only changes. Export preserves unknown desktop fields. Supported writes now include map links between imported layers, gap controls, selected gradients, scatter and strand controls, and selected particle and camera values. New mobile-only layers have no desktop source ID.

Some continuous controls preserve floating-point animation tracks, including subdivision phase, shape size range, UV mix, displacement strength and Perlin scale. These use linear interpolation. Easing, live expressions, all global bindings and nonuniform paths are still incomplete. Shuffled or time-dependent Random values are excluded from constant folding.

To inspect the importer across the whole bundled library, run the following after generating the archive.

```sh
PXC_INPUT_REPORT=/tmp/inputs.csv node android/tests/coverage.cjs
```

Each row identifies one serialized socket by project, node number and input index. **Queried during import** tracks calls to value and connection resolvers. It cannot confirm visual behavior. A queried socket can be used in a conditional check and an unmarked socket may be read directly for metadata or animation. Use layer renders to confirm a specific result.

### Reproducing random draws

The implementation follows the single-argument seed convention from the original [Random Shape](https://github.com/Ttanasart-pt/Pixel-Composer/blob/d6dfb0b993acaaa38000ea2c175d3f60c2b0c5f1/scripts/node_random_shape/node_random_shape.gml) and [Recursive Subdivision](https://github.com/Ttanasart-pt/Pixel-Composer/blob/d6dfb0b993acaaa38000ea2c175d3f60c2b0c5f1/scripts/node_recursive_subdiv/node_recursive_subdiv.gml) scripts. Arithmetic references include [RERand](https://gist.github.com/nkrapivin/ea4db4abb8a1994c0c1ba88f54196fa6) and [gamemaker-rand](https://docs.rs/gamemaker-rand/0.1.0/src/gamemaker_rand/lib.rs.html). The unit tests compare the mobile implementation to an independent BigInt model across 1,024 seeds. The mixed-operation vectors are regression fixtures. Direct verification against a native Pixel Composer runner is still pending.

The following optional probe generates an independent trace on a native runner. Use an isolated project because reseeding changes global state. Record the runner version and target with the trace.

```gml
// Run once in an isolated native GameMaker project, in a Create event.
// Each draw has its own statement to avoid argument evaluation differences.
var _seeds = [0, 1, 755153, 156600, 667682, 157890];
var _rows = [];
for (var _i = 0; _i < array_length(_seeds); _i++) {
    var _s = _seeds[_i];
    random_set_seed(_s);
    var _first = round(random(1) * 4294967296.0);
    var _fixed = random_range(-2, -2);
    var _index = irandom(6);
    var _signed = irandom_range(-11, 19);
    var _choice = choose(0, 1, 2);
    var _only = irandom(0);
    var _last = round(random(1) * 4294967296.0);
    array_push(_rows, [_s, _first, _fixed, _index, _signed, _choice, _only, _last]);
}
var _file = file_text_open_write("pc-random-trace.json");
file_text_write_string(_file, json_stringify(_rows));
file_text_close(_file);
```

```sh
GML_RANDOM_TRACE=/path/to/pc-random-trace.json node --test android/tests/raster.test.cjs
```

The test names the first mismatching seed and operation. Even when the draws agree, the call order in individual nodes and the rasterization of each shape still need layer comparisons.

## Testing the renderer in 0.16.0

Keep your edited mobile projects. Open **Assets → Desktop examples and collections**, choose an example, then tap **Open mobile graph** to import the new settings into a separate project. Existing mobile copies keep their converted settings. A saved cover can represent a different animation frame from the one selected in the editor.

- **Tree** — Play the timeline. The moving canopy is visible on the second Displace layer even with the falling particles out of view. Tap a trunk Outline and open **Directions and settings**. Each arrow toggles one direction. **All** toggles the group. The **Line** layer has separate range, dash, width curve and gradient controls.
- **Random Shape Processor** — Use **Desktop settings** on **Draw Random Shape** for the weighted shape counts, types, sizes, offsets, mirrors, cutouts, corners and sampling. The subdivision layer has separate split, phase, gap, palette and HSV inputs. Both layers offer the signed HTML5 random sequence for diagnosis. The native desktop sequence remains unverified.
- **Box Explode 3D** — Select the **3D Particle** source and tap **Use particle camera**. Inspect **World normals** and **Camera highlights** to see the mask. In **Desktop settings**, configure the orthographic view, lights, schedule, box, sphere or ring emission, lifetime, velocity, spin, scale, palettes, opacity, gravity and bounce. These controls apply to the simulation. Tap **Use fast preview** to return to the initial geometry. New imports use the connected mask in fast preview. Both modes allow manual adjustment of the mix.
- **Grass Block** — The strand gradient is evaluated at mesh vertices and interpolated between them. Blade motion, clump placement and shadow softness remain approximate.

Use the preview label to isolate the selected node. **Original inputs** opens the original graph with the corresponding desktop node first. This view preserves more information than the mobile renderer uses. Opening an edited desktop copy regenerates the graph. Save a mobile project to preserve mobile-only controls. Desktop export writes back supported literal fields and direction filters. It cannot round-trip every mobile setting.

### Temporary playback cache

Playback retains displayed frames in memory, with a maximum of 120 frames and 3, 5 or 8 MiB depending on device tier. The allowance comes from the existing worker cache budget. If a loop does not fit, its cached prefix is reused and later frames render on demand. Editing the graph, changing the preview target or resolution, pausing, hiding the app or opening a different project invalidates the cache. No preview files are written. Export renders at project resolution independently.

### Inspecting intermediate layers

After generating the bundled library, run the following commands from the repository root.

```sh
node android/tests/render-samples.cjs /tmp/tree android/assets Tree 7 layers
PARTICLE_CAMERA=1 node android/tests/render-samples.cjs /tmp/boxes android/assets 'Box Explode 3D' 0 layers
python3 android/tests/check-export.py Tree 7 /tmp/desktop-leaves.png --node 23
```

The first two commands write a dependency-ordered manifest in `layers.json` and native-size, straight-alpha RGBA buffers in `layer-<id>.rgba`. Use the desktop node number in the manifest to identify the corresponding export. Some derived helpers have no standalone desktop node. The third command requires a separately exported, same-frame 64 × 64 desktop PNG. Compare the first input layers before checking downstream composites. Set the same camera flag when checking an individual simulated layer.

## Testing the renderer in 0.15.0

Keep your edited copies. Reopen a bundled example or import the original desktop project again to apply the new settings. Use the same frame, resolution and seed when checking a result.

- Open **Tree** and change the seed on a Path scatter node by 1,000. Restore the original number and check the leaf clusters. Repeat on the sprite emitters in **Cyber Frame**. All six digits are editable.
- In **Random Shape Processor**, change the subdivision seed independently from the shape seed. Inspect the divider lines and the silhouette separately.
- Scrub **Star Collapse** to another frame and back. Newly imported random ellipse borders replay the same birth sequence after a seek. The rectangular emitter still uses the mobile random stream.

- In **Grass Block**, inspect the dirt patches and the shadow under the grass. In **Castle**, check wall thickness and the roof. The importer preserves smaller texture grids through supported filters.
- In **Ornate circle**, inspect the rings at full resolution. The graph requests 17- and 10-pixel inner strokes and radial color separation. Several dots still differ in color.
- In **Star Collapse**, look for rays pointing toward the center. The particle node has physics disabled. Its stored negative acceleration no longer reverses the sprites. In **Tree**, the trunk width follows its curve.
- In **Wavy Spiral**, watch the blue fade. The importer now honors the stepped palette. **Star Collapse** uses the desktop shader’s nonlinear gradient mode.

Open **Magic Circle** from the desktop examples and scrub to frame 52. Check the glow above the ring, the rotating star and solid backdrop. Full turns and smear lengths up to 512 px survive import. Axis-aligned smears skip empty texels. Ring-based Blobify preserves the source color. Gaussian blur skips empty samples in each scanline and preserves their original accumulation order.

In **Cyber Frame** and **Star Collapse**, scrub back across frame zero to check loop pre-roll. Periodic emitters now restart their schedule at the loop boundary. Newly imported random path emitters can sample cubic paths and respect animated spawn switches. A switch stops new births while existing particles finish their lifetimes. Older saved emitters keep their original seed stream.

Open **Assets → Desktop examples and collections → Sci-fi Hex Hole → Open mobile graph**. Inspect the wall at frame 24, then scrub across frames 46–49 to see the exposure, bloom and plane change. The wall uses a sampled cylinder profile, material coordinates, depth testing and backface culling. Try changing its elevation, height and azimuth. In **Wood Floor**, inspect the Simplex Noise, Stripe and Colorize outputs before the isometric projection.

Version 0.11.0 changed imported blend math, alpha overrides, curve handles, gradient radius, zigzag rotation, offset tracks, outlines, erosion and 2D extrusion. The random shape adapter uses a local WELL512 sequence with unsigned shifts. Replaying the same mobile seed is deterministic. A desktop runner can consume a different sequence or rasterize different edges.

Open **Assets → Desktop examples and collections → Cogwheels → Open mobile graph**. Scrub the timeline to see the gears rotate. In **Castle**, change the height map or wall connection on the textured isometric extrusion. In **Magic Circle**, try frame 52 after the rings appear. For **Wavy Spiral**, scrub across frame 12 to see how stripe offset and gradient shift affect the rings. **Edit preview as pixels** opens a flat copy of the cover.

The renderer also supports independently connected top, wall and height surfaces, gear teeth and bores, outline-only outputs, radial copies, curved strokes, sprite emitters, and selected animation history operations. Some simulations are approximations. The reference images are used in tests only and do not supply pixels to these layers.

- Smoke Explosion opens on the animated branch before the desktop sprite-sheet operation. The mobile sheet exporter has its own grid layout. Older drafts can retain the packet approximation. New single-brush imports use a density grid and a short feedback trail.
- Sci-fi Hex Hole still differs in illumination and the opening geometry. The camera adapter covers one orthographic scene arrangement. Tree and Grass Block still use approximations for procedural placement and lighting.
- Timing adapters target compositions of at most 16,384 pixels. History replay is bounded to three nested evaluations and three million node-pixels per replay. When the budget runs out, loop and hold use the current input and trails stop accumulating older frames.
- Some imported shader settings and curves remain fixed. A mobile save retains the graph. Exporting a desktop copy only writes the static fields supported by the adapter.

## Desktop examples and node coverage in 0.18.0

Open **Assets → Desktop examples and collections**. Swipe the category bar to reach Collections or All. Search by title. **Wood Floor** is a useful graph to start with. **Swing** demonstrates applying a collection to your selected layer.

| Library | Included | Original output has a mobile approximation |
| --- | ---: | ---: |
| Sample projects | 15 | 14 |
| Getting started | 17 | 3 |
| Canvas template | 1 | 1 |
| Reusable collections | 82 | 65 |
| Total | 115 | 83 |

The counts above use the 48-node profile. All 115 contain at least one convertible branch. The 32-node profile reached 77 original outputs, including 8 of the 15 sample projects. Castle, Grass Block, Magic Circle, Ornate circle, Random Shape Processor and Sci-fi Hex Hole exceed the 32-node limit and open on intermediate branches. The 64-node profile reached 83 outputs, including 14 of the 15 sample projects. A mapped output means the mobile graph can reach the selected output through approximations. Even graphs with every surface mapped can look different. The [per-example report](example-coverage.csv) lists branches, folded values and unresolved types. Of the 15 sample projects, only Smoke Explosion opens on an intermediate branch on this profile. Tutorial text is available in Project notes. Interactive desktop slides and desktop keyboard shortcuts are not emulated.

- **Open mobile graph** creates a new editable project. A partial graph opens on a mapped branch. The details screen flags an unavailable original output.
- **Edit preview as pixels** starts from the saved thumbnail at its stored resolution. The preview may be a cover image. This is a single Image layer.
- **Explore original graph** lets you search all serialized nodes, follow input references by number, and edit simple and structured values. **Open edited copy** regenerates a mobile approximation from the detached desktop data. This can omit mobile-only edits. Keep the original project.
- 54 collections offer demo inputs and **Apply to a copy of my project**. This copies the selected branch and, for two-input collections, the current output branch. The original stays in Assets. The result must fit the phone's graph and memory limits.
- **+ → Desktop catalog** is the searchable index of 982 active desktop definitions. Tap an adapter to add the equivalent mobile node. **+** also lists all 166 native mobile types directly.

The [per-node report](desktop-coverage.csv) distinguishes 145 approximate surface adapters, 41 static value evaluators, eight routing types, 25 types with limited support and 763 graph-only definitions. The importer also accepts the legacy Grid Noise name. The limited cases include specific path, 3D scene, simulation and time-based input combinations. Some settings are resolved during import and cannot be edited individually. Image references only resolve against a small set of included sprites. All other file paths are inert.

Values are sampled on import. Numeric tracks use linear interpolation and may lose easing, precision and per-axis detail. The FLIP solver and cube emitter are bounded mobile approximations. Both replay deterministically when seeking. Desktop scripts, plugins, external resources and general scene or simulation execution remain unavailable. Coverage counts are compatibility measurements. Visual fidelity requires desktop reference renders.

## Editing on a phone

- **Canvas** opens Dusk ridge on first launch. Drag the ring to move the sun and the diamond to resize it. Tap a number for an exact value or the diamond in the inspector to animate it. Pinch or double-tap to zoom. The preview plus zooms in. Fit restores the entire canvas. Grid shows coarser divisions when zoomed out, then individual pixels as you zoom in. The ± control works even when your keyboard has no minus key.
- **Graph** lets you move cards, pan, pinch, use the minimap and fit the graph. Drag an output to an input, or tap the two sockets in order. Drag an output to empty space to add an effect. Tap the plus on a wire to insert an effect on that connection. Visible layer numbers update after inserting or rewiring. Internal IDs stay stable. The multi-select tool lets you group and move cards together.
- **Timeline** offers playback, scrubbing and keyframes. Choose a node from the compact selector, choose a parameter, enter a value and set a key. Repeat at another frame. Integer and color keys support Linear, Hold, Ease-in, Ease-out and Smooth. Tap the frame rate to change duration and speed. Once stops at the last frame and omits looping in GIF exports.
- **Assets** opens from the project title and contains New, Open file, saved projects and the Dusk ridge and Orbit examples. An example opens a fresh copy. Open a card's menu to duplicate it or recover its previous saved revision as a separate copy. The current project cannot be deleted until another project is open. Local drafts are erased if you clear app data or uninstall. Save editable copies outside the app regularly.
- **+** opens a searchable node library. Browse categories, star favorites and revisit recent additions. The list filters by compatible inputs when adding from the graph.

Drag or tap the inspector grip to collapse, open or expand it. In landscape the inspector moves to the side. Under **Inspector toolbar → sliders icon**, choose left-handed controls, pressure-sensitive brush sizing or pen-only drawing and handles. Fingers still navigate the preview. Two-finger tap undoes and three-finger tap redoes. Gestures and handles can be disabled. Undo and redo advance once per tap by default. Enable hold-to-repeat for a 550 ms delay followed by one step every 190 ms.

Hover over a control for its label. In Draw pixels, hover to inspect coordinates and color. With pressure enabled, Auto gives a pen 1–6 px and fingers 1 px. A numeric size sets the pressure ceiling. A 1 px ceiling always draws one pixel. The readout shows pen pressure and actual width. Hardware hover and pressure depend on the pen and Android input driver.

Sphere and cube have center, radius and rotation handles. Particles have position, spread, direction and arc controls. Slide the mint handle horizontally for angle. The older defaults are preserved when opening old files. Save a separate copy before editing, since older releases may reject projects containing the expanded node parameters.

The center Chat button opens the [assistant and its offline node guide](ASSISTANT.md). Model requests are opt-in. Sessions stay with their project and edits can be undone as one operation.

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

The release path checks the certificate against `release-cert.sha256`. GitHub Actions rejects a partially configured key or a mismatched certificate. The offline path also verifies the signature of the last signed APK, matches the signing library and aligned APK hashes, and checks the package entries against the aligned file and the current asset directory.

For an offline release, use the matching source checkout and extract the trusted Offline-signing artifact from the run. Set `MOBILE_STORE_PATH` and `MOBILE_STORE_PASSWORD` privately or keep the PKCS12 file and password in ignored `android/.signing/mobile.p12` and `android/.signing/password` with owner-only access. Set `UNSIGNED_SHA256` to the final `build/unsigned.bin` hash in the assembly log. Run this from the repository root.

```sh
bash android/release.sh /private/kit "$UNSIGNED_SHA256" Pixel-Composer-Mobile-0.20.0.apk Pixel-Composer-Mobile-0.21.0.apk
```

The repository contains the public certificate fingerprint only. Future releases require the same private key. Keep a separate secure backup. The workflow does not provision repository secrets.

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

Android reports the app memory class in MiB. Low-RAM devices use the first row regardless of memory class. The browser default is the middle row.

| Memory class | Longest side | Nodes | Cache per job | Image data | History per stack | Draft edge | GIF input pixels | Sheet input pixels |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Below 160 | 512 | 32 | 12 MiB | 6 MiB | 6 MiB | 192 | 32 × 2²⁰ | 3 million |
| 160–255 | 768 | 48 | 20 MiB | 10 MiB | 10 MiB | 288 | 64 × 2²⁰ | 5 million |
| 256 and above | 1024 | 64 | 32 MiB | 16 MiB | 16 MiB | 384 | 120 × 2²⁰ | 8 million |

- 166 mobile node types, up to 120 frames at 30 fps. Projects can reach the memory limit earlier if many branches must stay live together. Cache budgets cover retained render surfaces and pooled buffers. Working memory during evaluation, WebView, GL overhead, thumbnails and temporary export data require additional space. A larger project may exceed another device's limits.
- Export size checks use width × height × frame count. Sprite sheets fill rows in a near-square grid with transparent padding. WebViews without compression streams use a three-million-pixel canvas fallback. GIF transparency is binary. Frames with more than 255 opaque colors use a reduced palette.
- Image import resamples one frame to the canvas. The metadata limit is two million JSON characters, including retained desktop data. Local image bytes are stored separately. Portable mobile projects include the pixels as Base64. Undo and redo each retain up to 40 changes, subject to their memory budgets.
- The reader accepts plain JSON, zlib and PXCX containers. A desktop copy writes uncompressed JSON with supported static input changes. It preserves original topology and unsupported fields. The original header and thumbnail are omitted. Acceptance by the desktop executable still needs testing. Open only trusted desktop files.
- Built-in WebGL 2 presets have a CPU fallback. The 3D nodes render a textured primitive to a 2D surface. Arbitrary shaders, external meshes, desktop plugins, Lua and full scene editing are outside this build.

## Development

Use a full checkout including datasrc and scripts. Run from the repository root with Python 3 and Pillow, Node.js 22, JDK 17 and ANDROID_HOME pointing to Android SDK platform 35 with build tools 35.0.0.

```sh
python3 android/pack.py android/assets/archive.js
node --test android/tests/*.test.cjs
node android/tests/coverage.cjs
node android/tests/render-samples.cjs /tmp/pc-render
python3 android/tests/compare-samples.py --check /tmp/pc-render
bash android/build.sh
```

The packer reads the welcome files, collections, five image assets and active node descriptions. It extracts port labels from available desktop scripts. The generated archive loads on demand. Generated data stays out of Git. The coverage script regenerates both CSV reports using the default 48-node profile.

### Visual regression checks

Run the sample renderer with an optional second argument pointing to the extracted assets directory of an earlier APK. To compare two runs, pass the earlier and later output directories to `compare-samples.py` in that order. Use Pillow 9.1 or newer. Both renderers use the CPU execution path on the 64-node profile. Each render uses the editable graph. The script reads the saved preview separately.

The comparison composites both images on #171525, resizes each to 64 × 64 with a box filter, then averages absolute channel differences on a 0–255 scale. CI checks a per-artwork ceiling for 14 outputs. These ceilings flag regressions against this build. They do not establish visual equivalence, and large uniform backgrounds can make a badly rendered subject look numerically close.

The benchmark uses frame 0 except for Magic Circle (52), Sci-fi Hex Hole (24), Smoke Explosion (10) and Wavy Spiral (12). The saved desktop covers have no guaranteed matching frame. The script marks partial outputs as unscored. The desktop cover for Smoke Explosion is a sprite sheet. Accurate desktop parity testing still needs frame-indexed RGBA exports at the native resolution, including the original assets, seeds and runtime version.

### How rendering and storage work

- `assets/registry.js` defines versioned node descriptors, categories, parameter bounds, input ports and desktop mappings. Schema 2 keeps the `pcm-1` envelope. The loader upgrades unversioned nodes without modifying the original object and rejects unknown future revisions.
- `assets/session.js` keeps inverse edits for changed nodes, order, and project fields. Image bytes are shared until replaced. `assets/vault.js` commits the project, recovery revision, index and binary assets together in IndexedDB. Renaming a project reuses its image records. Unreferenced assets are deleted in the same transaction. Thumbnail updates run after rendering and may lag a save.
- `assets/scheduler.js` runs one preview with one replaceable queued request. A drag can display completed drafts while newer input is pending. Once the control is released the full-resolution request takes priority. Switching projects terminates the worker.
- `assets/pipeline.js` requests output, selection and visible cards. Cards use up to 144 × 88 pixels. `assets/execution.js` follows dependencies and retains version information after evicting cached surfaces. A valid downstream result can skip an entire upstream branch.
- `assets/gpu.js` handles 25 types using integer WebGL 2 textures. Consecutive supported passes reuse textures. A CPU consumer or requested preview reads pixels back. CPU buffers are also pooled. Context loss clears the GPU state and retries the frame on the CPU. Other types and unsupported parameter combinations use CPU algorithms. See `TextureGraph.ops` for the list.
- `assets/streams.js` exports each GIF frame or a row of PNG cells from a separate render job. The worker waits for acknowledgment of each chunk. Android stages the result in its cache in pieces of at most 96 KiB and copies it to the system picker destination. Keep enough free space for both copies. Canceling a job drops its temporary file. The browser download path assembles a Blob.

Run `node android/tests/benchmark.cjs benchmark.json` to compare cold, cached and edited Dusk ridge frames at 128, 256 and 512 pixels square. The benchmark checks cache reuse and pixel equality against a fresh render. Actions includes the results and UI screenshots in the UI-checks artifact. These CPU timings describe the runner. Device measurements require separate profiling.

The eight browser suites use playwright-core and Chrome. Serve `android/assets` on localhost port 8765 so Chrome can load worker scripts. Run `node android/tests/compatibility.cjs /path/to/v06/android/assets` against the shipped 0.6 checkout to compare 35 graphs at four frames each. GitHub Actions also checks the APK signature, ZIP integrity and Android 15 launch. See [the roadmap](ROADMAP.md) for the intended scope and test gates.

## Renderer measurements for 0.21.0

[Build 55](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52132325804) tested [4dacd71](https://github.com/Aeunal/Pixel-Composer-bridged/commit/4dacd71513fb3ab817401dc3b8319023f69ad700). All 116 tests passed. The Android 15 emulator tested the upgrade from 0.20.0. Host tests of the renderer extracted from the signed APK reproduced all 15 outputs and checked 75 frame visits including 28 repeated visits.

The 14 scored projects averaged 12.4355 mean absolute RGB error. All 14 scored frames were unchanged. Frame 57 in Hex Hole gave 16.04 as a separate timing check. The desktop preview has no reliable frame number. It stays outside the fixed-frame benchmark.

Smoke Explosion contains the only serialized frame array among the 15 samples. A separate test of the **live** render at Threshold 5 compares each of 24 frames with the corresponding 32 × 32 desktop surface before particles. Mean RGB error was 0.182 on the 0–255 scale. The first difference appeared on frame 2 and the peak was 0.452 on frame 13. The final sheet is excluded from the mean. Its crop, timing and later particle stages need separate verification.

| Project | Frame | RGB error |
| --- | ---: | ---: |
| Box Explode 3D | 0 | 14.94 |
| Castle | 0 | 15.89 |
| Cogwheels | 0 | 7.43 |
| Cyber Frame | 0 | 17.26 |
| Grass Block | 0 | 10.00 |
| Magic Circle | 52 | 6.16 |
| Ornate circle | 0 | 4.68 |
| Random Shape Processor | 0 | 19.42 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Smoke Explosion | 10 | Unscored |
| Spiral | 0 | 5.54 |
| Star Collapse | 0 | 8.28 |
| Tree | 0 | 10.93 |
| Wavy Spiral | 12 | 7.06 |
| Wood Floor | 0 | 9.80 |

## Renderer measurements for 0.20.0

[Build 53](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52092507288) tested [e68ba02](https://github.com/Aeunal/Pixel-Composer-bridged/commit/e68ba027fca856fac4472310683dc6733ad2feb0). All 111 tests passed. The Android 15 emulator checked the update from 0.19.0. The renderer extracted from the signed APK reproduced all 15 sample outputs and passed 75 frame visits, including 28 repeated visits.

The 14 comparable covers averaged 12.4355 RGB error. No individual score increased. The saved covers lack frame metadata. Extra diagnostic frames are excluded. Smoke Explosion has a desktop sprite sheet and a partial mobile graph.

| Project | Frame | RGB error |
| --- | ---: | ---: |
| Box Explode 3D | 0 | 14.94 |
| Castle | 0 | 15.89 |
| Cogwheels | 0 | 7.43 |
| Cyber Frame | 0 | 17.26 |
| Grass Block | 0 | 10.00 |
| Magic Circle | 52 | 6.16 |
| Ornate circle | 0 | 4.68 |
| Random Shape Processor | 0 | 19.42 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Smoke Explosion | 10 | Unscored |
| Spiral | 0 | 5.54 |
| Star Collapse | 0 | 8.28 |
| Tree | 0 | 10.93 |
| Wavy Spiral | 12 | 7.06 |
| Wood Floor | 0 | 9.80 |

## Renderer measurements for 0.19.0

[Build 50](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51868865069) tested [4e4ffcf](https://github.com/Aeunal/Pixel-Composer-bridged/commit/4e4ffcf357a4cec6648433ac32ac829026758036). The 103 tests passed. Replaying 75 visits across the 15 examples agreed with cold evaluation, including 28 repeated visits. The Android 15 emulator tested installation over 0.18.0.

The signed assets averaged 12.4508 over 14 comparable covers with no increase in any individual score. The desktop frame of each saved preview is unknown. The extra frame 57 check for Sci-fi Hex Hole scored 16.04 and is excluded from the mean. Smoke Explosion is a partial output.

| Project | Frame | RGB error |
| --- | ---: | ---: |
| Box Explode 3D | 0 | 15.15 |
| Castle | 0 | 15.89 |
| Cogwheels | 0 | 7.43 |
| Cyber Frame | 0 | 17.26 |
| Grass Block | 0 | 10.00 |
| Magic Circle | 52 | 6.16 |
| Ornate circle | 0 | 4.68 |
| Random Shape Processor | 0 | 19.42 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Smoke Explosion | 10 | Unscored |
| Spiral | 0 | 5.54 |
| Star Collapse | 0 | 8.28 |
| Tree | 0 | 10.93 |
| Wavy Spiral | 12 | 7.06 |
| Wood Floor | 0 | 9.80 |

Layer diagnostics captured 408 full-resolution surfaces. Replaying the original desktop FXAA on identical inputs at Ornate circle 27 gave a mean absolute RGB difference of 0.0395 and a maximum channel difference of one. Tests that switch a single setting measure sensitivity only. For example, disabling the strand force changes 422 pixels at node 3 of Grass Block at frame 13 and 330 pixels at the output. Native same-frame intermediate surfaces remain necessary for full validation.

## Renderer measurements for 0.18.0

[Build 49](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51800517902) tested [c945ea2](https://github.com/Aeunal/Pixel-Composer-bridged/commit/c945ea27b80641eb6a039a16a76b52208ed4e1c9). The suite passed 98 tests. In the Android 15 emulator an 11-node draft survived the upgrade and the exported GIF decoded to 24 frames. A separate replay exercised 75 visits across all 15 graphs, including 28 returns to previously rendered frames. This checks deterministic replay on the mobile renderer. It does not establish identical random streams on a desktop runner.

| Project | Frame | RGB error |
| --- | ---: | ---: |
| Box Explode 3D | 0 | 15.15 |
| Castle | 0 | 15.89 |
| Cogwheels | 0 | 7.43 |
| Cyber Frame | 0 | 17.26 |
| Grass Block | 0 | 10.00 |
| Magic Circle | 52 | 6.16 |
| Ornate circle | 0 | 4.72 |
| Random Shape Processor | 0 | 19.42 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Smoke Explosion | 10 | Partial |
| Spiral | 0 | 5.54 |
| Star Collapse | 0 | 8.28 |
| Tree | 0 | 10.93 |
| Wavy Spiral | 12 | 7.06 |
| Wood Floor | 0 | 9.80 |

The full mean was **12.45** over the 14 mapped outputs using the signed APK assets. No unrounded per-project error increased. The desktop inputs were saved covers. The native desktop intermediate layers and exact cover times were unavailable.

The Hex Hole benchmark stays at frame 24. A separate sweep showed brighter panels at frame 57, with some extra history edges. Smoke Explosion is unscored. Of the 18 requested sheet cells the last five are transparent. At frame 10 the density no longer clears the first threshold. At frame 15 the second threshold removes the remaining feedback. Box highlights are active but the projected boxes are still clustered.

Smoke replay retains one simulation per worker. Density snapshots have a 262,144-cell budget. The seek-local texture cache holds at most 64 inputs of up to 65,536 bytes each and is released after evaluation. Verify playback on actual devices before drawing conclusions about sustained frame rate.

## Renderer measurements for 0.17.0

[Build 48](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51764442679) tested [edf8799](https://github.com/Aeunal/Pixel-Composer-bridged/commit/edf8799ce73220adf0245b72856f9eee279b9b60). These scores use the CPU renderer from the signed package, the saved desktop covers and the fixed frames below. The underlying animation times may differ. Smoke Explosion has a sheet as its cover and stays outside the mean. The Android 15 upgrade test used the test-signed pair. The offline release checks the production certificate separately.

| Project | Frame | Mean absolute RGB error |
| --- | ---: | ---: |
| Box Explode 3D | 0 | 15.15 |
| Castle | 0 | 15.89 |
| Cogwheels | 0 | 7.43 |
| Cyber Frame | 0 | 17.26 |
| Grass Block | 0 | 11.16 |
| Magic Circle | 52 | 6.16 |
| Ornate circle | 0 | 5.28 |
| Random Shape Processor | 0 | 19.42 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Smoke Explosion | 10 | Partial |
| Spiral | 0 | 5.54 |
| Star Collapse | 0 | 8.28 |
| Tree | 0 | 10.93 |
| Wavy Spiral | 12 | 7.06 |
| Wood Floor | 0 | 9.80 |

The mean was **12.58** over 14 scored graphs. All passed the per-project unrounded regression check. Relative to 0.16.0, the three improvements came from Random Shape Processor, Tree and Grass Block. Other fixed-frame scores held steady. The optional Box Explode 3D camera scored 21.17.

### Interpreting the remaining differences

- **Random Shape Processor** now has the horizontal arms. Interior cuts, grooves and corner silhouettes differ. Changing the subdivision seed by one changed 722 pixels in that layer and 140 in the composite. Changing the shape seed by one changed 812 in the raw mask and 1,978 in the composite. These observations measure sensitivity to inputs. Identifying the first difference against native output requires matching layer exports.
- **Tree** changed 367 leaf-layer pixels between frames 0 and 7. Cluster spacing and trunk shading are still approximate. **Grass Block** has darker blades and a weaker shadow. Neither scene includes a reference for the individual force or displacement layers.
- **Box Explode 3D** needs native birth, depth and camera traces before switching the default preview. **Sci-fi Hex Hole** needs a matched frame for the cylinder, material and lighting passes.
- **Castle** and **Cyber Frame** retain differences in scatter and emission. A different generator alone made the map-scatter case worse in a trial. The current defaults keep the existing results while the relevant draw order remains incomplete.

### Validation and cost

The suite ran 95 tests. All 115 bundled graphs retained their original data through an unedited round trip. The independent seed model and the mixed-operation regression vectors run in the suite. Separate checks covered 75 frame visits and nine seed edit/restore cases. The optional importer report contains 35,704 serialized sockets. The count of queried sockets is not an estimate of desktop rendering parity.

The simple linear displacement path copies one RGBA word per destination pixel. Radial masks reject unreachable radii and evaluate one half or quadrant when the shape and cutout have matching symmetry. Compared with the general paths in the first 0.17 build, 1,024 generated mask cases and 1,024 displacements gave the same bytes. An isolated host run measured median layer time at 6.70 ms on a 512 × 512 displacement and 1.56 ms for a 64 × 64 random shape. Timings vary with the host. In an alternating host test of the 15 graphs, the sum of per-project median cold CPU times rose by 2.8% relative to 0.16.0. Each median used 11 measured passes after three warm-ups. Some seeded operations still cost more. Physical device performance remains unmeasured.

A 30-frame cache test for each of Tree, Random Shape Processor and the simulated Box Explode 3D camera required no additional render jobs on the second loop. The cache held 480 KiB for each of the two 64 × 64 examples and 1,920 KiB for the 128 × 128 camera example.


## Renderer measurements for 0.16.0

[Build 46](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51635854327) tested [0d1c27a](https://github.com/Aeunal/Pixel-Composer-bridged/commit/0d1c27af32b82f444ec1b743817e311f7e621712). The same 15 graphs ran against assets extracted from the signed APK. Across 14 comparable saved covers, mean absolute RGB error was **14.10** on a 0–255 scale. Images were composited on #171525 and reduced to 64 × 64. No unrounded default score increased against the signed 0.15.0 baseline. Build 46 passed 86 tests. Its Android 15 emulator retained an 11-node draft during the upgrade and exported a 24-frame GIF. Smoke Explosion outputs one simulation frame at a time. Its saved cover contains a sprite sheet.

| Project | Frame | Mean absolute RGB error |
| --- | ---: | ---: |
| Box Explode 3D | 0 | 15.15 |
| Castle | 0 | 15.89 |
| Cogwheels | 0 | 7.43 |
| Cyber Frame | 0 | 17.26 |
| Grass Block | 0 | 11.74 |
| Magic Circle | 52 | 6.16 |
| Ornate circle | 0 | 5.28 |
| Random Shape Processor | 0 | 37.68 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Smoke Explosion | 10 | Unscored |
| Spiral | 0 | 5.54 |
| Star Collapse | 0 | 8.28 |
| Tree | 0 | 13.43 |
| Wavy Spiral | 12 | 7.06 |
| Wood Floor | 0 | 9.80 |

### What the layers show

- In **Tree**, the original desktop Perlin track ends at 360° on frame 30. The imported 30-frame loop now samples 0° through 348°. The gradient displacement strength of 0.012 stays in normalized coordinates. Frame 7 changes 333 of 4,096 pixels on the isolated foliage layer while its undisplaced input and trunk remain fixed. The wind and two displacement passes were checked against the [original shaders](https://github.com/Ttanasart-pt/Pixel-Composer/tree/d6dfb0b993acaaa38000ea2c175d3f60c2b0c5f1/shaders) on Mesa at frames 0, 7, 15, 22 and 29 using shared inputs. This isolates shader math. Native leaf geometry is still unverified.
- In **Random Shape Processor**, node 42 uses seed 755153 and node 6 uses seed 156600. Incrementing the former alone changed 1,115 final pixels. Incrementing the latter alone changed 138. These are sensitivity checks. The shape branch has a different second shape choice between the two supported random streams at draw 12. The split branch first differs at draw 10. The native runner's sequence and the saved silhouette remain unresolved.
- **Box Explode 3D** uses matching depth-tested triangles for color and normal outputs. Camera mode restores the bright edges, but frame 0 scores 21.17 with different box placement. The default stays on fast preview. Camera simulation covers cuboid particles with geometric emitters, an orthographic focus camera and a maximum of 100 visible particles. Path, arbitrary mesh and external data emitters and a complete scene renderer remain open.
- **Sci-fi Hex Hole** still diverges in the projected wall, opening and light response. **Wood Floor** retains grain and edge differences. **Ornate circle** retains dot and line differences. Native same-frame intermediate exports are needed to assign those residuals to specific passes.

A host-side preview queue check replayed all 30 frames of Tree, Random Shape Processor and simulated Box Explode 3D. Each second loop reproduced all 30 frames without worker requests. Tree and Random Shape Processor each used 480 KiB of retained pixels. Box used 1,920 KiB. These figures exclude canvas memory and JavaScript object overhead. On-device frame times still require profiling.

In an alternating CPU test on Node 24 with fresh render caches, the sum of the 15 project medians was 3.01 seconds versus 3.35 seconds in 0.15.0. Each median used 11 trials after three warm-ups. Individual timings varied. Box Explode increased from 34 to 52 ms with its additional normal branch. Avoiding work on unused mask inputs is a priority for the next pass. These timings do not measure WebView frame rate.

## Renderer measurements for 0.15.0

[Build 45](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51586842854) tested [30f0e8f](https://github.com/Aeunal/Pixel-Composer-bridged/commit/30f0e8fcfff8123484b399551a7c54f1be8e635c). The Android 15 emulator checked the upgrade from 0.14.0 with disposable test signatures. The separate release check verified the signed APK against the previous release certificate and compared every asset with this checkout.

### Same-seed replay

The import follows [Pixel Composer at d6dfb0b](https://github.com/Ttanasart-pt/Pixel-Composer/tree/d6dfb0b993acaaa38000ea2c175d3f60c2b0c5f1/scripts). The relevant scripts are `random_function`, `node_recursive_subdiv`, `node_scatter`, `node_path_bridge`, `dynaDraw_circle_fill`, `node_strand_create`, `node_strand_render`, `node_particle`, `area_function` and `__VFX`.

- The fast first draw uses the four WELL512 words needed after a restart. Fractional seeds interpolate between adjacent first draws. Subdivision runs breadth first with a separate color seed. Bridge scatter tracks the copy index, scale draws, distance slots, wiggle and color. Random ellipse borders advance by 1,000 per enabled spawn. Pixel snapping acts on the rotated origin.
- All 82 automated tests and 55 isolated OpenGL comparisons passed. The signed renderer reproduced the full benchmark. A separate CPU replay check covered 75 frame visits across 15 graphs. All 28 repeated visits matched earlier output byte for byte. In nine imported nodes across six projects, adding 1,000 to a seed changed pixels. Restoring the original seed reproduced every original byte.
- A diagnostic compared 10,000 seeds, generated as `i * 7919 % 1000000` for `i = 0..9999`, against an independent implementation of the one-argument initializer in [GameMaker HTML5](https://github.com/YoYoGames/GameMaker-HTML5/blob/b32e6cd1b71d1f8ce98aae57b52bc1ea2206fc24/scripts/functions/Function_Maths.js). All first nine draws agreed. Draw ten agreed for 4,975 seeds. Later draws can differ because the mobile sequence uses a logical right shift where HTML5 uses an arithmetic shift. A global shift change worsened the shape benchmark. The native desktop runner still needs separate traces.
- On the Node 24.24 host, the sum of 15 per-project median process CPU times was 3.76 s with 11 measured runs after three warm-ups. A separate seven-run wall-clock check measured 3.15 s after two warm-ups. Relative to the preceding release, process CPU time fell 1.5% and wall time rose 8.4%. Order alternated, with fresh render caches. In a separate check of the eight changed nodes with fixed input textures, the sum of their median render times rose from 7.42 ms to 7.88 ms over 35 runs after ten warm-ups. The timings were noisy, including on unchanged outputs. Physical-device performance remains unverified.

### Desktop previews and signed Android renderer

Mean absolute RGB difference uses a 0–255 scale. Both images are composited over `#171525` and box-filtered to 64 × 64. The original preview may represent another frame. The benchmark keeps the selected frame fixed. Six scored outputs improved and eight remained byte-identical.

| Sample | Frame | RGB error |
| --- | ---: | ---: |
| Random Shape Processor | 0 | 37.68 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Cyber Frame | 0 | 17.26 |
| Castle | 0 | 15.89 |
| Box Explode 3D | 0 | 15.15 |
| Tree | 0 | 14.04 |
| Grass Block | 0 | 12.37 |
| Wood Floor | 0 | 9.80 |
| Star Collapse | 0 | 8.32 |
| Cogwheels | 0 | 7.43 |
| Wavy Spiral | 12 | 7.07 |
| Magic Circle | 52 | 6.16 |
| Spiral | 0 | 5.54 |
| Ornate circle | 0 | 5.28 |
| **Mean of 14 outputs** | | **14.19** |

Smoke Explosion remains unscored. The desktop preview contains a sprite sheet. For visual inspection, the 18 frames at desktop slots 3–20 were packed into five columns from the mobile graph before the final sheet operation. Density persists too long. The pressure solver, per-particle frame selection and final sheet operation are incomplete.

### What still differs

- **Random Shape Processor** uses the original subdivision rules. The earlier silhouette and cutout still differ. With seed 755153, the first disagreement with the HTML5 calculation occurs at draw 12, where the second shape is selected. Export the native mask before erosion and nine-slice scaling to isolate this stage.
- **Sci-fi Hex Hole** matches the tested wall texture, including alpha. The light in the center remains even at the closest frame. Check projected floor depth, visibility, outlines and glow before changing the texture.
- **Cyber Frame** snaps the transformed sprite origin. Rectangular emitters still use a mobile sequence. Applying the alternative birth stream increased cover error, so it stays restricted to supported random ellipse borders.
- **Castle** uses deterministic sampling of a weighted mask. Two-pixel sprites now cover a square. The shrub on the right is small and the roof and walls still differ. Check the upstream noise, level and mask before changing scatter density.
- **Box Explode 3D** lacks the camera normal texture used by its edge mask. A test using mobile projected normals raised the error to 16.85. The experimental camera and normal mask remain disabled. Compare per-spawn transforms, palette draws and depths first.
- **Tree** follows the bridge span lengths and independent scale and color draws. The trunk and crown still differ. **Grass Block** imports the mesh angles and separates strand painting from geometry. The native script reuses a random value for the triangle and the first barycentric coordinate. That produced a hollow ring here, so the mobile implementation uses the third reserved mesh seed for triangle selection. Strand forces remain approximate.
- **Ornate circle** still has blue dots where the preview is cyan. **Star Collapse** retains a wide red band. Inspect the inputs to the final palette and glow passes at full resolution. Small details have little weight in a 64 × 64 comparison.

A separate sweep measured all 300 frames of seven animated graphs against their respective desktop covers. These minima quantify sensitivity to timing. They do not establish the original frame or replace the scores above.

| Sample | Frames checked | Closest frame | RGB error there |
| --- | ---: | ---: | ---: |
| Cogwheels | 30 | 3 | 4.94 |
| Cyber Frame | 30 | 18 | 15.76 |
| Magic Circle | 80 | 46 | 3.88 |
| Sci-fi Hex Hole | 70 | 57 | 18.36 |
| Spiral | 30 | 18 | 5.19 |
| Star Collapse | 30 | 3 | 7.74 |
| Wavy Spiral | 30 | 11 | 3.61 |

## Renderer measurements for 0.14.0

[Build 44](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51483753847) tested [c5d6364](https://github.com/Aeunal/Pixel-Composer-bridged/commit/c5d6364f48611113b3dd04e8e16a426ecffd8eb3). The signed APK contains the same assets and passed the release certificate and payload checks.

- All 77 tests and 55 isolated desktop OpenGL cases passed. New checks cover grayscale noise with a six-digit seed, radial chromatic aberration and two gradient interpolation modes. The GL checks use fixed inputs and 64 × 64 RGBA outputs.
- The Android 15 emulator retained an 11-node draft across the test-signed update from 0.13.0. The release signature was checked separately against the previous release APK.
- The worker replay check matched 75 of 75 visits, including 28 repeats. Seven scored graphs improved, and seven returned identical RGBA bytes. CI compares unrounded scores with the preceding release.
- On the Node 24.24 host, the sum of the 15 per-graph medians was 2.68 s, down 17% in a paired run. Order alternated across versions with a fresh render cache, two warm-ups and seven measured renders per graph. Ornate circle benefited from grouping wide stroke samples into runs and reusing identical stripe rows. Some graphs took longer, including Star Collapse. Device timings and memory use still need physical testing.

### Desktop covers and Android output

Scores use mean absolute RGB difference on a 0–255 scale after compositing over `#171525` and box filtering to 64 × 64. The saved covers can show different animation frames. The APK assets were run through the worker on the host with the 64-node profile.

| Sample | Frame | RGB error |
| --- | ---: | ---: |
| Random Shape Processor | 0 | 39.38 |
| Sci-fi Hex Hole | 24 | 36.72 |
| Cyber Frame | 0 | 17.63 |
| Castle | 0 | 16.31 |
| Box Explode 3D | 0 | 15.15 |
| Tree | 0 | 14.55 |
| Grass Block | 0 | 12.75 |
| Wood Floor | 0 | 9.80 |
| Star Collapse | 0 | 8.45 |
| Cogwheels | 0 | 7.43 |
| Wavy Spiral | 12 | 7.07 |
| Magic Circle | 52 | 6.16 |
| Spiral | 0 | 5.54 |
| Ornate circle | 0 | 5.28 |
| **Mean of 14 outputs** | | **14.44** |

Smoke Explosion is unscored. For diagnosis, 18 outputs of the partial graph were packed into five columns using desktop slots 3 through 20. The smoke stays dense much longer than in the cropped cover. The mobile graph still lacks the full smoke solver and sheet output.

### Checking the animation frame

A separate sweep compared all 300 frames across seven timelines to their saved covers. The nearest mobile frame measures how sensitive the score is to timing. The actual frame of each cover remains unknown. These minima do not enter the benchmark.

| Sample | Frames checked | Nearest frame | RGB error there |
| --- | ---: | ---: | ---: |
| Cogwheels | 30 | 3 | 4.94 |
| Cyber Frame | 30 | 18 | 15.91 |
| Magic Circle | 80 | 46 | 3.88 |
| Sci-fi Hex Hole | 70 | 57 | 18.36 |
| Spiral | 30 | 18 | 5.19 |
| Star Collapse | 30 | 7 | 7.48 |
| Wavy Spiral | 30 | 11 | 3.61 |

### Where the remaining differences start

- **Random Shape Processor** still has a narrower silhouette. Check the generated mask before erosion and nine-slice scaling. The saved seed reaches the generator. Desktop intermediate exports are needed to isolate random draw order from rasterization.
- **Sci-fi Hex Hole** matches the tested wall-texture chain. The center stays too light even at frame 57. Inspect depth, floor occlusion and the glow mask after projection.
- **Box Explode 3D** requires the particle camera's normal output for its edge mask. An experimental approximation increased the error and was excluded. Compare the particle transforms and depth buffer before enabling highlights.
- **Cyber Frame** uses fractional emitter positions and a first movement step at birth. The textured random stream and turning remain approximate. **Tree**, **Castle** and **Grass Block** still need comparisons of path scatter, placement masks and strand geometry respectively.

## Renderer measurements for 0.13.0

[Build 43](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51339245545) tested [3752b61](https://github.com/Aeunal/Pixel-Composer-bridged/commit/3752b618688681e9123a75fec707c140a9f309c3). [Build 41](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51287834192) supplies the 0.12.0 baseline. The two signed APK checksums are in [SHA256SUMS](SHA256SUMS).

- All 73 tests and 51 desktop OpenGL comparisons passed. Three circular radii and four smear directions extend the 44 comparisons in 0.12.0. The archive checks cover 115 graphs, 83 mapped outputs and 249 sampled frames.
- Android 15 retained an 11-node draft across the test-signed upgrade from 0.12.0. The offline release signer verified APK v2 and v3, the pinned certificate, the previous signed package and all payload entries.
- A separate replay check used five visits per sample, including 28 repeated visits. All 75 worker outputs matched the fresh CPU render or a previously verified visit after serialization.
- A host CPU comparison alternated version order, used a fresh render cache and took the median of seven renders after two warm-ups on Node 24.24.0. Magic Circle fell from 1264 to 496 ms, Cyber Frame from 292 to 173 ms and Star Collapse from 209 to 116 ms. Several small graphs varied by a few milliseconds. These timings exclude importing, playback caching and device GPU work.

### Saved covers

This uses the same frames and 64-node CPU profile as 0.11.0. The metric is mean absolute RGB error after compositing over #171525 and box filtering to 64 × 64. It cannot establish native pixel parity or exact animation timing. Smoke Explosion has a multi-frame cover and a partial graph, so it stays outside the average.

| Sample | Frame | 0.11.0 | 0.12.0 | 0.13.0 |
| --- | ---: | ---: | ---: | ---: |
| Box Explode 3D | 0 | 15.15 | 15.15 | 15.15 |
| Castle | 0 | 18.89 | 17.85 | 17.82 |
| Cogwheels | 0 | 7.43 | 7.43 | 7.43 |
| Cyber Frame | 0 | 29.92 | 18.45 | 18.31 |
| Grass Block | 0 | 20.20 | 13.97 | 13.45 |
| Magic Circle | 52 | 22.24 | 12.32 | 6.16 |
| Ornate circle | 0 | 22.74 | 7.47 | 7.47 |
| Random Shape Processor | 0 | 39.76 | 39.38 | 39.38 |
| Sci-fi Hex Hole | 24 | 36.98 | 36.98 | 36.72 |
| Spiral | 0 | 16.93 | 5.70 | 5.54 |
| Star Collapse | 0 | 21.22 | 9.30 | 8.73 |
| Tree | 0 | 25.94 | 14.59 | 14.59 |
| Wavy Spiral | 12 | 7.93 | 7.93 | 7.93 |
| Wood Floor | 0 | 10.70 | 9.80 | 9.80 |
| **Mean of 14 outputs** | | **21.14** | **15.45** | **14.89** |

Seven comparable outputs improved and the other seven were byte-identical to 0.12.0. With two render directories, `python3 android/tests/compare-samples.py --check BASELINE CURRENT` fails on an unrounded increase or a lost output. The workflow runs this comparison against the previous release using the same packed archive.

The seven remaining errors above 10 are concentrated in seeded geometry (Random Shape Processor), the projected wall and light response (Sci-fi Hex Hole), sprite distribution (Cyber Frame), masks and foliage (Castle), the approximate cube simulation (Box Explode 3D), path scatter (Tree), and strand placement and lighting (Grass Block). Exact desktop exports at matching seeds and frames are needed to isolate those differences. The experimental particle camera is excluded.

## Renderer measurements for 0.11.0

[Actions run 40](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51150573286) built [e2359cc](https://github.com/Aeunal/Pixel-Composer-bridged/commit/e2359cc9b070bbd36730a5d241062ea8e4947391). All 64 automated tests and all 36 shader comparisons passed. The archive test sampled 249 frames across 83 mapped projects. An Android 15 emulator retained an 11-node draft through an upgrade from 0.10.0 to build 11040 using the test signer.

The separately signed APK passed v2 and v3 verification against the previous release certificate. All 34 payload entries matched the emulator package. Rendering from extracted release assets reproduced all 15 mobile frames byte for byte. The three isolated passes checked with the PNG tool were Sci-fi Hex Hole nodes 6 and 11 at frame 24 and Wood Floor node 4 at frame 0. Each matched the corresponding Mesa shader result at all 4,096 pixels.

### Byte comparisons

Run `python3 android/tests/shader-check.py` from a checkout with the original shaders and a packed archive. The Linux test uses software OpenGL via Mesa and EGL. It runs the original fragment programs with GameMaker's base sampler declared, editor directives removed, dithering off, nearest sampling and 8-bit RGBA surfaces. It fails on any differing byte. The mobile side uses the CPU evaluator. The 36 cases cover 10 shader programs.

- 24 controlled cases cover four blend modes, both channel sampling modes, offsets, zigzags and curves.
- Nine passes use Sci-fi Hex Hole at frame 24. The test feeds desktop shader results into subsequent reference passes. Untested incoming textures are shared. This isolates the named passes from the rest of the scene.
- Three passes use Wood Floor's tiled simplex texture and two stripe inputs.

A local replay test compared 60 evaluations of six imported graphs after serialization with fresh CPU renders. All matched, including 24 repeated frame visits. This checks seeking and caching. The original GameMaker runner, graphics drivers and other input combinations can produce different results.

### Full desktop exports

For a strict comparison, export an unscaled, single-frame RGBA8 PNG from the same desktop project. Match the frame index, seed, project dimensions, active output and any history leading to that frame. For example, run these commands from the repository root with the packed archive and actual desktop files.

```sh
python3 android/tests/check-export.py 'Castle' 0 /path/to/castle.png
python3 android/tests/check-export.py 'Sci-fi Hex Hole' 24 /path/to/zigzag.png --node 6
```

The optional node ID selects the corresponding mobile layer. Pass `--assets /path/to/extracted/assets` to use a particular APK. The test rejects resized images and unmapped final outputs. It compares every RGBA byte, including RGB under transparent pixels, then reports the first differing coordinate and maximum deviation per channel. Real full-resolution desktop frame exports were unavailable for this release.

### Saved preview comparisons

The 15 bundled projects include 256 × 256 saved covers. Some omit the frame index. The preview check composites both images over the same dark background and resizes to 64 × 64 with a box filter. Lower mean absolute RGB error is closer on a 0–255 scale. All comparisons use the same mobile frame in each build. Smoke Explosion's sprite sheet has no equivalent single-frame output and is excluded.

| Sample | Frame | 0.10.0 error | 0.11.0 error |
| --- | ---: | ---: | ---: |
| Box Explode 3D | 0 | 17.26 | 15.15 |
| Castle | 0 | 23.95 | 18.89 |
| Cogwheels | 0 | 7.80 | 7.43 |
| Cyber Frame | 0 | 29.75 | 29.92 |
| Grass Block | 0 | 20.17 | 20.20 |
| Magic Circle | 52 | 25.29 | 22.24 |
| Ornate circle | 0 | 22.73 | 22.74 |
| Random Shape Processor | 0 | 40.26 | 39.76 |
| Sci-fi Hex Hole | 24 | 63.45 | 36.98 |
| Spiral | 0 | 21.10 | 16.93 |
| Star Collapse | 0 | 24.11 | 21.22 |
| Tree | 0 | 25.85 | 25.94 |
| Wavy Spiral | 12 | 10.10 | 7.93 |
| Wood Floor | 0 | 12.68 | 10.70 |
| **Mean across 14 samples** | | **24.61** | **21.14** |

Ten preview scores improved. Cyber Frame, Grass Block, Ornate circle and Tree increased by 0.01–0.17. A lower average can still mask visible differences in edges, simulated motion and fine details.

## Renderer measurements for 0.10.0

[Actions run 39](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/51030000248) built [ac247a3](https://github.com/Aeunal/Pixel-Composer-bridged/commit/ac247a364990da128708f7d0e835cc65075f7374). The archive test sampled 249 frames from 83 projects with mapped outputs on the default profile. The graph renderer reached 14 sample outputs, up from 11 in 0.9.0.

All 60 automated tests passed. The Android 15 emulator retained an 11-node draft through an update from 0.9.0 to build 10039 with a disposable test key. The release APK passed v2 and v3 signature checks against the certificate used for 0.9.0. Its payload matched the emulator build. Rendering directly from the signed APK assets reproduced the 15 measured images byte for byte.

A local playback check evaluated 391 frames across the 15 samples, including repeated frames after backward seeks. The repeated frames agreed byte for byte with fresh CPU renders. A separate check sampled all 30 Wavy Spiral frames and found 30 distinct outputs. On the 64-node profile, serializing and reopening all 15 mobile graphs, rendering an interaction preview and then requesting the full image reproduced the measured frames byte for byte. These checks cover the CPU path.

The mean absolute RGB error for the 11 artworks with mapped outputs in both versions fell from 64.92 to 21.37. The following table also includes three newly connected outputs. The 0.9.0 value for those three comes from the intermediate branch that was available.

| Sample | Mobile frame | 0.9.0 error | 0.10.0 error |
| --- | ---: | ---: | ---: |
| Box Explode 3D | 0 | 45.91 | 17.26 |
| Castle | 0 | 83.79 | 23.95 |
| Cogwheels | 0 | 48.81 | 7.80 |
| Cyber Frame | 0 | 31.78 | 29.75 |
| Grass Block | 0 | 32.26 | 20.17 |
| Magic Circle | 52 | 71.89 | 25.29 |
| Ornate circle | 0 | 34.64 | 22.73 |
| Random Shape Processor | 0 | 52.96 | 40.26 |
| Sci-fi Hex Hole | 24 | 76.37 | 63.45 |
| Spiral | 0 | 177.41 | 21.10 |
| Star Collapse | 0 | 46.14 | 24.11 |
| Tree | 0 | 128.66 | 25.85 |
| Wavy Spiral | 12 | 68.18 | 10.10 |
| Wood Floor | 0 | 52.61 | 12.68 |

## Verification for 0.9.0

[Actions run 50935657752](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50935657752) uses [690e308](https://github.com/Aeunal/Pixel-Composer-bridged/commit/690e30850485826c354531caa943a03518a454c8). The archive test parses all 115 projects, compares unchanged export data to the parsed input, and checks surface rendering. For each of 78 mapped outputs it also renders the first, middle and last frames at the imported resolution. A non-template output must show variation in at least one of these frames. This detects uniform frames and some wiring failures. It does not compare results with GameMaker.

The browser test opens the gallery, decodes the artwork thumbnails, inspects original graphs, edits a preview, applies Swing to a copy and adds Perlin through the catalog. Additional local checks compared CPU and worker results for each of 152 nodes at default, minimum and maximum control settings on a 37 × 23 image. All 456 comparisons matched.

All 52 automated tests passed without skips. The Android 15 emulator used a disposable test signer for both versions. The 11-node draft survived the upgrade and GIF export produced 24 decodable frames. The release APK passed v2 and v3 verification with the same certificate as signed 0.8.0. All 32 payload entries matched the Actions test package. See [SHA256SUMS](SHA256SUMS) for the signed download checksum.

## Verified checks for 0.8.0

[Actions run 50880995231](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50880995231) built [ec66f76](https://github.com/Aeunal/Pixel-Composer-bridged/commit/ec66f7609ca37d7e3b0a577c78960ef39b8ca16c) as build 8031. All 44 unit tests and seven Chrome suites passed. The signed update matches the 0.7.5 certificate and the 26 payload entries in the tested package. Use the [release checksum](SHA256SUMS) to identify the update. The disposable test APK uses another certificate.

| Coverage | What was exercised |
| --- | --- |
| Touch editing | Negative value replacement, signed timeline keys, grid, zoom, fit, undo hold and release, solo restoration, and wire insertion with display numbers 3 → 4 → 5 |
| Stylus | Simulated hover, pen-only gestures, a one-pixel light mark, a six-pixel heavy mark and cancelled-stroke rollback |
| Compatibility | 140 mobile reference frames, legacy default positions, shader fallback and the desktop fixture |
| Assistant | Simulated Chat Completions responses, preview attachment, scoped tools, invalid edit rejection, undo, session reload and usage totals |
| Android 15 emulator | Updated 0.7.5 in place, reopened the 11-node project, saved a GIF through the system picker, decoded all 24 frames and opened the native connection form |

For a physical-device check, open **Assets → Orbit**, select **3D sphere** and drag each handle. Try a negative angle in the exact editor and in Timeline. Open **+ → Draw pixels**, leave the size on Auto and hover before touching the pad. Check that the coordinates and swatch follow the pen, and compare light and firm strokes. These tests still need a physical pen. The assistant also needs testing against your live model provider.

## Verified checks for 0.7.5

[Actions run 50804646849](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50804646849) built [the mobile sources](https://github.com/Aeunal/Pixel-Composer-bridged/commit/ec321fae2f0a66f14ea18f9539a8294d27e47476) as build 7526. All 38 unit tests and five Chrome suites passed.

| Check | Result |
| --- | --- |
| Mobile CPU reference | 35 graphs at four frames matched v0.6 byte for byte |
| Chrome software WebGL 2 | 46 of 48 comparisons were exact. The largest channel difference was 1 on a scale of 0–255 |
| 20-node GPU chain with three textures' worth of cache | One readback for the requested output. A separate mixed graph recovered on the CPU after simulated context loss |
| Three 512 × 512 images | Reused the same three asset records on rename, recovered the old pixels after replacement and reimported a portable project larger than 4 MB |
| Streamed export | The encoder handled 24 frames at 512 × 512. The PNG test checked frame pixels and transparent sheet padding |
| Android 15 emulator | An 11-node v0.7 draft reopened after the update. The Android picker saved a 128 × 80 GIF and an independent decoder loaded all 24 frames |

The emulator used a shared test certificate for both installations. The separately signed release uses the v0.7 release certificate. All 24 entries of the signed APK matched the test package payload. See [SHA256SUMS](SHA256SUMS) for the release checksum. Results cover these fixtures on the runner. Check actual phone latency under **Project menu → Render statistics → Profile this device**.

## Verified checks for 0.7.0

[Actions run 50777149500](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50777149500) built [a255b45](https://github.com/Aeunal/Pixel-Composer-bridged/commit/a255b453e88127da71dd65962a8658041ea33fac). All 28 unit tests and three Chrome suites passed. The tests exercised rapid edits, preview pixel equality, switching projects while rendering, export cancellation, compatibility mode, migration, an unreadable draft and all 12 static desktop adapters. The [UI checks and benchmarks](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50777149500/artifacts/17427830614) expire after seven days.

An Android 15 emulator created an 11-node draft in a fresh build of the v0.6 source, installed v0.7 over it and reopened the draft with the background renderer active. Both test builds used the same temporary key. The offline release was signed separately. Its signing certificate matches the previously distributed v0.6 APK. All 21 application entries matched the Actions test APK. The three extra META-INF files in the test build belong to its test signature. See [SHA256SUMS](SHA256SUMS) for the signed release hash.

| Regression fixture | Result |
| --- | --- |
| Dusk ridge at 49 × 35 with each mobile node type, sampled at four frames | All 140 output frames matched the v0.6 CPU renderer byte for byte |
| 256 × 256 embedded image plus 240,000 characters of desktop metadata | 40 retained edits in v0.7, up from 10 in v0.6 |
| 512 × 512 Dusk ridge with Shape selected | 2,344,960 bytes of initial preview pixels, zero on an unchanged frame and 2,190,080 after moving the shape |

The transfer numbers cover pixel buffers only. The worker also retains full-resolution surfaces for graph evaluation. These checks do not establish physical phone frame rates or desktop visual parity.

## Verified checks for 0.6.0

[Actions run 50755058959](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50755058959) at [4fd9fea](https://github.com/Aeunal/Pixel-Composer-bridged/commit/4fd9fea29096099d99e59374e3807a1b1dd30d8a) passed all 20 unit tests and both Chrome suites. An Android 15 Pixel 6 emulator added a solid color to Dusk ridge, stopped the app, upgraded from build 6014 to 6015 and reopened the 11-node draft. These packages were compiled from the same source and signed with the same temporary test key. The [UI checks and benchmarks](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50755058959/artifacts/17418565169) and [emulator screenshot](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50755058959/artifacts/17417678519) expire after seven days.

The separately signed 0.6.0 APK uses the aligned output from that run. Its v2 and v3 signatures were verified and all 17 package entries matched the test build byte for byte. The [0.6.0 checksum](SHA256SUMS) identifies this offline-signed file. The test APK has a different hash and certificate. Stylus testing used simulated pen events in Chrome. Physical S Pen behavior and native file picker flows remain device checks.

## Verified checks for 0.5.0

[Actions run 50710571071](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/50710571071) passed 17 automated tests and the headless Chrome interaction suite. Android 15 on an emulated Pixel 6 installed the APK, started the editor and exposed Add node and Export to UI Automator. The app process reported 44,362 KiB PSS at that instant. This is a launch snapshot and excludes other processes such as the WebView renderer. Native picker round trips, hardware-specific performance and desktop visual parity still require separate testing.
