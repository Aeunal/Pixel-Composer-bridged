# Editable PixelFX curriculum

Read [Lessons learned](migration/LESSONS-LEARNED.md) before starting or integrating a conversion.

Goal: users and the in-app assistant can build, inspect and change the mechanisms behind an effect. Keep the bundled [PixelFX reference](https://github.com/patch-gg/pixelfx/tree/5294518ce7c72e48b6100a744596e0acf57f2826) and its notices intact. Existing stage files and graphs must keep rendering the same way. Use this document for handoffs. Update the checkboxes and evidence with each release.

## Milestones in dependency order

- [x] **1. Pixel coordinates and attachment points.** Support pixel-addressable graph geometry alongside the existing percentage controls. Define a project origin and named points in local pixels. Expose them to chat, persist them across save, export and graph embedding, and let stage clips rotate, mirror and scale around them. Make it possible to attach one layer to a point on another, including moving joints. Test asymmetric origins, odd sizes, offsets, mirroring, playback, seek, undo, export and legacy placement.
- [x] **2. Mathematical fields and reusable subgraphs.** Give a bounded graph of arithmetic, trigonometry, comparisons, palette sampling, noise and local pixel coordinates access to time, seed and typed inputs. Support inspectable, reusable groups with explicit ports. Bound work and nesting, reject cycles, avoid executing imported scripts. Test CPU parity, determinism and device budgets.
- [x] **3. Additive light.** Carry color and emitted light separately through composition. Include radial and segment falloff, independent intensity, clamping and transparency. Compare over transparent, light and dark backgrounds.
- [x] **4. Particle behavior.** Reproducible emission, stable particle IDs, independent random streams, lifetimes, motion, oscillation, color, size, visibility and illumination. Inspect a particle by ID. Validate seeks, loop phase and edits to seed, length and rate.
- [x] **5. Live input and recording.** Sample pointer, pen pressure where supported, position, speed and direction. Record time-stamped paths and support replay, smoothing, distance sampling and world-space trails. Distinguish moving a rigid local effect from following historical positions. Require deterministic export after recording.
- [x] **6. Coverage and visual regression.** Trace original operations and helpers. Map each to exact, approximate, missing or blocked, with evidence. Compare individual layers and full frames for color, alpha, light, spatial error, temporal changes, loop seams, transformations and parameter sweeps. Budget memory and frame time on phones. Expose failures and differences to the assistant.
- [ ] **7. Reconstruct and teach.** Start with Laser Bolt and progress through diverse families before expanding to all 244. Retain Original, Editable and synchronized Compare views. Index verified graphs by technique, with reusable components, parameter semantics, editable examples, provenance, measured results and known gaps. Publish coverage per effect. A runtime wrapper or flattened sprite does not qualify as an editable reconstruction.

## Progress and next handoff

[Preview 0.32.0, build 77](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52685050201) completed milestone 1. See [Pivots and attachments](STAGES.md#pivots-and-attachments). The graph now has pixel_line, pixel_shape and named point metadata. AI operations can set and remove graph points. The stage editor handles layer links and animated hand, ankle, head, chest and pelvis targets. Existing projects default to Center. Stage scrubbing now preserves the requested frame when pausing.

Run the Node suite from the repository root. The attachment tests compare all 72 individual default Laser Bolt dash line calls to PixelFX, check graph metadata and undo, and exercise the moving hand, mirroring, rotation, scale and backward seeks. The phone test covers point creation, attachment controls, scrub, layer order and reload. The packaged renderer also passed 488 normal and mirrored origin checks and 1,022 finite joint checks. Matching the isolated dashes does not establish whole-bolt parity.

[Preview 0.33.0, build 78](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52711060347) completed milestone 2. [Fields and reusable graphs](FIELDS.md) documents the language, field editor, pixel inspection, CPU work limits and the new chat operations. Instances are independent editable copies with RGBA ports. Field groups use named numerical inputs. The phone layout test creates a copy, scrubs the body field, probes a pixel, rejects an invalid edit and applies and undoes a valid one.

Run `node --test android/tests/fields.test.cjs` to compare the isolated Laser Bolt shade pass. All 15 frames at lengths 20, 40, 56 and 80 match RGBA byte for byte in cold and cached rendering. The Twin Moons example also matches cached and cold output for all 72 frames. The native size is preserved in playback. The benchmark logs median and p95 field frame times on the test host. Physical Android frame times remain unmeasured.

[Preview 0.34.0, build 79](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52728981789) completed milestone 3. Read [Additive light](LIGHTING.md) for the node controls, composition rules and two projects. Native graphs carry separate RGB emission and RGBA color. Both the phone inspector and the assistant can probe them. The preview, slideshow and export share the light math.

The [lighting tests](tests/lighting.test.cjs) compare the editable Laser Bolt shade, cross and four light sources against the corresponding upstream passes. All 180 samples agree on every RGBA byte across 15 frames, four lengths and three backgrounds. The sparkle helper has its own animated pink halo. Omitting it changes even distant pixels. A second test replays the original floating-point light calls, including those on moving dashes, and checks the whole emission plane for all 15 frames. Replaying inputs verifies the kernels only. The saved graph does not yet generate the tail or spiral sparks.

[Preview 0.35.0, build 80](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52750785550) completed milestone 4. [Particle graphs](PARTICLES.md) covers Beat, Cycle, Stream, Burst and Array schedules, motion, per-ID rules, painting, inspection and clip overrides. The 20-node Laser Bolt graph now generates the moving dashes behind the body, spiral sparks, glint and all light. The [particle tests](tests/particle.test.cjs) compare 180 full frames across four lengths and three seeds. Base RGBA, emission and final RGBA match the original exactly at the tested stationary origin. Keep the older 32-node approximation and isolated studies out of the full-effect count.

Use the original PixelFX catalog for reference and for trying attacks, pivots and parameterized graph instances on characters. Publish verified editable graphs as examples alongside the desktop examples. [Attack Lab](examples/Attack-Lab.pcm.json) exercises this split with the original Lightning call performance and an editable Storm Hand graph. The graph origin followed the near hand for 54 active frames. Seven nonsequential seeks matched the sequential renders.

[Preview 0.36.0, build 82](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52754184688) completed milestone 5. [Recording paths](PATHS.md) explains touch and pen recording, replay modes, pivot and joint tracking, world-space emission and the separate trail brush. An existing layer keeps its old behavior until these controls are enabled. [Comet Pen](examples/Comet-Pen.pcm.json) uses synthetic pressure and [Hand Trail](examples/Hand-Trail.pcm.json) uses the near hand of a character. The rig and path are independent position sources.

Tests compared four 90-frame sequences (local, released particles, released particles with trail, and character attack) with 16 random-access checks each after serialization. The two editable examples exported byte-identical GIFs and sprite sheets before and after scrubbing. The GIF encoder now rounds the cumulative time to centiseconds. Each 90-frame example encodes 3.00 seconds at 30 fps, up from 2.70. Android hardware pen pressure and latency remain to be measured.

[Preview 0.37.0, build 83](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52758663591) delivered the milestone 6 comparison tools and initial coverage audit. [PixelFX comparison](FX-REVIEW.md) explains the gallery, inspector, assistant tools and reproducible tests. The default effect audit traced 21,912 frames across all 244 references. The coverage CSV generator lists imports, shared children, runtime requirements, observed drawing calls, missing routes and suggested graph nodes. The index regenerated identically. Calls through a painter are only part of the work. Fog uses a direct row helper, for example. Keep source dependencies visible when checking coverage.

**Current verification boundary.** 32 native effect graphs have passed full timeline comparison. There are 212 reference-only effects. An operation mapping is an approximate reconstruction lead until a fixture proves the specific use. 26 effects use one or more unmapped painter operations. The remaining effects still need a helper-by-helper review before they can be classified as reconstructible. Character choreography and simulations require separate tests. The draft comparator measures raw effects. It does not score a staged performance. The stage placement fixture covers 64 Laser Bolt transformations, and the inspector reports local timings. Physical device profiling and broad option sweeps remain open.

### Slideshow templates and pivot motion

[Preview 0.38.0, build 84](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52813349961) adds [layered performances](STAGE-TEMPLATES.md) for all 244 catalogue entries. All 12 chained moves expose independently timed children. Effect-only insertion omits the demonstration scene. Separate character, dummy, ground, backdrop, front and rear passes support keyed depth. Flight clips bind two named points and can follow a moving target. The editable staff examples exercise both mechanisms.

Keep the verified-graph count separate. Template clips still call the bundled effect modules. No new low-level reconstruction is claimed here. The three additions to the MIT reference core expose timing and moving origins, visible rig pixel ownership and optional on-body passes. Preserve the default reference draw and compare it with the pristine upstream checkout. Prioritize shared lighting across passes, independent mask sources, camera tracks and splitting procedural phases where the source has no explicit cue sheet.

### Responsive trails

[Preview 0.39.0, build 86](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52820753529) adds path orientation and bending to graph and separated PixelFX layers ahead of reconstruction. [Trail controls](STAGE-TEMPLATES.md#turn-and-bend-trails) describe default selection, pivot placement, motion history, pen pressure and limitations. [Curved flight](examples/Curved-Flight.pcm.json) tests a gem-to-target shot. [Pen fireball](examples/Pen-Fireball.pcm.json) uses a synthetic figure eight in the same event format as a pen stroke. Test the original fixed rendering separately from path-driven playback. For reconstruction, preserve explicit head, tail and emission planes so a plume can later inherit motion at particle birth.

### Reconstruct and teach

[Preview 0.40.0, build 88](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52867189793) starts milestone 7. The [verified recipes](FX-REVIEW.md#verified-recipes) now include Whirlpool and Coin Spin. Both are made of native editable graph nodes. New templates use these graphs and Laser Bolt for supported independent passes. Existing reference clips are preserved on load. [Layer navigation](STAGE-TEMPLATES.md#open-a-layer-source) connects the editor, graph inputs, cue sources and the original player.

[Preview 0.41.0, build 89](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52935663456) adds [XP Orb](examples/XP-Orb.pcm.json). Its 27 nodes reconstruct the [source](assets/pixelfx/src/fx/pickups/xp-orb.js) in two independently editable passes. A Cycle emitter recovers each fleck’s position at birth and integrates drift for its own age. Array emitters sample the taper and core at distinct times. Local dots snap before placement. Dither on the ribbon follows the mirrored screen grid. All 54 frames matched on four passes for seeds 2, 7 and 42, plus reverse playback with seed 93 and a custom five-color palette. The four recipes now expand palette overrides into editable colors and retain original options for source navigation. Custom light gain and chained cues still use the reference.

[Preview 0.42.0, build 90](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52936639326) adds [Gem Spin](examples/Gem-Spin.pcm.json) and [Heart Pickup](examples/Heart-Pickup.pcm.json). Both have distinct rear and front graphs, editable palettes, seed bindings and ordinary field and particle passes. See [recipes and precision checks](FX-REVIEW.md#verified-recipes). A facet map and repeated particles are available for other projects. Heart Pickup stamps its miniature hearts using a repeated grid and a rule. The generic reference sprite operation remains unmapped.

[Preview 0.43.0, build 91](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52937682730) adds [Collect Burst](examples/Collect-Burst.pcm.json) and [Impact Frame](examples/Impact-Frame.pcm.json). Both one-shots are generated entirely from editable fields, particles and blending. Collect Burst uses a deterministic angular integrator with separate drag and floor controls. Impact Frame uses editable angular arrays with a jittered core. All eight native templates now use graphs for the original scene background and floor, too. Opening a saved graph-only slideshow bypasses the reference imports. The gallery, original player, comparison tools and mixed projects can still load the originals.

[Preview 0.44.0, build 93](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52938859413) adds [Arrow](examples/Arrow.pcm.json) and [Energy Disc](examples/Energy-Disc.pcm.json). Arrow separates the shaft, feather poses, binding, steel tip, glint and wind. Energy Disc separates its trails, toothed rim, sparks and lights. Tests cover all four passes, including minimum and maximum disc controls, plus 1,592 staged frames across the ten recipes and their GIF and sheet exports.

[Preview 0.45.0, build 94](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/53012767103) adds [Bullet Tracer](examples/Bullet-Tracer.pcm.json). The graph separates smoke volume, dashed trail, spark motion, slug and lights. It covers the original speed range up to 910 px/s. Full stage comparisons now cover 1,664 frames, GIFs and sheets across the eleven graphs.

[Preview 0.46.0, build 96](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/53013281490) adds [Sunburst](examples/Sunburst.pcm.json) with tapered strokes and separate rotating light segments. Local coordinate rounding for glints and light endpoints matters at vertical angles, especially at frames 0 and 60. The regression fixture checks both. Staged coverage now includes 2,144 frames.

[Key Glint](examples/Key-Glint.pcm.json) adds a separate dithered floor shadow and an editable metal profile. Its moving band, traveling light and spark trajectories share the same rocking pose. The 240 staged frames and exports bring the total to 2,384 frames across thirteen graphs.

[Preview 0.47.0, build 97](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/53013661288) exposes each original range and palette in Graph inputs. A swatch change updates ports that still match the original binding. It preserves local colors, other variables, wiring, expressions, keyframes and edits to the stamp or field. Reference metadata is checked against the source for every supported recipe.

**Preview 0.48.0** adds [Eclipse](examples/Eclipse.pcm.json). The front layer has a selective emission mask. The sky uses curved polar strokes and glows. It matches all 480 staged frames including the translucent and transformed variants. The total is 2,864 staged frames.

[Power Star](examples/Power-Star.pcm.json) matched 192 staged frames and both exports. Adjust rockPct and swellPct or edit the beveled face, alternating rays and spinning sparks independently.

**Preview 0.49.0** includes Power Star and Potion. [Potion](examples/Potion.pcm.json) matched 288 staged frames and both exports. Use tiltPct and sloshPct to vary the glass rotation and liquid motion separately. The bubbles pop where they meet the surface.

[Crystal Shard](examples/Crystal-Shard.pcm.json) matched 384 staged frames and both exports. Edit the 22 cutting planes and 11 projected fracture segments, then change the orbit or light pulse.

The low-RAM test loads all available templates with a 32-node budget and checks that oversize passes retain the original source. [Device limits](STAGE-TEMPLATES.md#low-memory-devices) apply to each pass.

[Loot Beam](examples/Loot-Beam.pcm.json) uses separate rear and front graphs of 25 and 29 nodes. Both fit the 32-node profile. The full graph requires 53 nodes. The 288 staged frames, GIF and sprite sheet matched. See [Elliptical bands](PARTICLES.md#elliptical-bands) to edit the waves.

[Ripples](examples/Ripples.pcm.json) matched 240 staged frames and both exports. Change the spread and vertical scale, then edit the surface slope, arc formulas or glint path separately.

[Drip](examples/Drip.pcm.json) matched 192 staged frames and both exports. Toggle Show stone or change the drop height. The puddle, two wavefronts, pinched neck, drop, rebound and light are editable.

[Hit Spark](examples/Hit-Spark.pcm.json) matched 60 staged frames and both exports. Edit the launch cone, delay, drag, collisions and taper. Fractional aim uses thousandths of a radian. Finer settings retain the source.

[Parry](examples/Parry.pcm.json) matched 120 staged frames and both exports. Change the blade angle formulas, widening arcs, launch velocities, friction or rising-star lift.

[Impact timing](STAGE-TEMPLATES.md#impact-timing) preserves four Hit Spark cues in Arrow Shot and Pistol Shots. All 680 frames and 64 seeks matched, including isolated transparent cue GIFs and sprite sheets. These moves still need additional layers before the entire performance is native.

The arrow and three tracers now travel on editable subframe tracks. With both the impacts and projectiles converted, the same 680 frames, 64 seeks and transparent cue exports matched again. This extends two existing recipes to nested layers.

[Pistol shot](examples/Pistol-shot.pcm.json) matched 216 staged frames and both exports. Edit the smoke curl, warm and cool ramps, brass spin and slide, flame lobes, flying grains, spark streaks and light separately.

[Pistol Shots](STAGE-TEMPLATES.md#impact-timing) now has nine separately editable effect layers on supported profiles. The same 680 frames, 64 seeks and isolated GIF and sheet tests passed with all three flashes included. The character, target and scenery still use the original renderer.

[Shotgun blast](examples/Shotgun-blast.pcm.json) matched 384 staged frames and both exports. Edit the delayed shell, three flare ramps, spread of ten pellets, powder, rolling smoke and independent lights.

[SMG burst](examples/SMG-burst.pcm.json) matched 120 staged frames and both exports. Twelve overlapping shots have separate per-shot random streams, casing flights, haze, streaks and flashes.

Rocket Launcher's [Shotgun blast cue](STAGE-TEMPLATES.md#impact-timing) matched 884 staged frames, 32 out-of-order seeks, a transparent GIF and six sheet pages. Its rocket, explosion and actors still use the reference player.

[Plasma shot](examples/Plasma-shot.pcm.json) matched 96 staged frames and both exports. Edit the churning knots, molten neck, droplets, corona, streaks and lighting. Timed array detaches droplets and their lights in World particles mode.

[Cannonball](examples/Cannonball.pcm.json) matched 456 staged frames and both exports. Edit the iron ball, crescent, clipped flare, wadding, smoke lobes and distance-based trail.

[Rocket](examples/Rocket.pcm.json) matched 144 staged frames and both exports. Edit hull and paint stamps, exhaust diamonds, drifting gas, sparks and nozzle lighting separately.

[Bubbles](examples/Bubbles.pcm.json) matched 480 staged frames and both exports. Edit the vent, shafts, translucent bubble rims, drift and pops separately.

[Ricochet](examples/Ricochet.pcm.json) matched 132 staged frames and both exports. Edit dust, sparks, surface tint, skid and tracer.

[Water Jet](examples/Water-Jet.pcm.json) matched 120 staged frames and both exports. Edit jet length, flow, spray, mist and lighting.

[Halo](examples/Halo.pcm.json) matched 240 staged frames and both exports. Choose Open effect only for a fixed head profile. Live pose reactions still use PixelFX.

**Next work continues milestone 7.** Reconstruct pose-dependent masks and Magic Missile. Test the actual children of a chained move before promoting cue instances. Keep a reference option for light overrides, character reactions, and other combinations outside verified coverage. Continue recording source dependencies, editable controls, measurements, differences and teaching examples per effect.

## First benchmark

[Laser Bolt](assets/pixelfx/src/fx/projectiles/laser-bolt.js) uses 128 × 32 pixels, origin (108, 16), 15 frames at 30 fps, default length 40 and seed 2. Its tail is local to the projectile. For the same phase and placement, two different motion histories must produce the same original bolt. Test a curved finger trail separately.

The initial 32-node experiment sampled dashes and approximated the body, tip and light. Its 87.2% silhouette intersection over union (alpha > 200) did not capture missing spiral sparks, banded shading, glow or flicker. Keep it out of the verified examples. Reference calls over 15 frames: 72 lines, 80 radial glows, 15 shade passes, 315 dots, 347 sparkle pixels and 15 segment glows. A call count is a diagnostic, never a visual pass criterion.

For each reconstruction, document the source revision and options, inventory the draw calls and helpers, test isolated components, then run full animation comparisons. Change palette, length, seed, orientation, position, scale and playback rate on both implementations. Record unexplained differences and avoid silent substitutions. Preserve accepted desktop sample results and rerun the Android suite before delivery.

## Baseline

Preview 0.31.0 includes 244 authored origins, 228 away from the canvas center, 73 performed actions and 132 effect factories. The general compositor rotates clips about their centers. Keep that behavior for files without explicit pivot data.

### Parallel migration pilot

[Build 119](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/53220264132) verified Bubbles, Ricochet and Water Jet. [Build 121](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/53221164205) added standalone Halo and passed 308 editor tests, desktop shaders, phone workflows and the Android 15 launch check. The signed Preview 0.67.0 payload passed all four [stage and export checks](FX-REVIEW.md). Keep actor-linked Halo and Hit Flash on their reference paths until a native pose mask can reproduce the head, outlines and recoloring. Magic Missile still has pixel differences.

### In-progress editable drafts

| Draft | Reproduction and outstanding work |
| --- | --- |
| [Magic Missile](migration/Magic-Missile.pcm.json) | [Conditional random draws and tail ordering](migration/magic.md) |
| [Rain Splash](migration/Rain-Splash.pcm.json) | [Interference, beads and rebound](migration/rain.md) |
| [Hit Flash](migration/Hit-Flash-mask.pcm.json) | [Direct RGB outputs and live actor requirements](migration/hit.md) |

These files stay outside the APK and verified totals. Keep each handoff with its editable project, supported settings, comparison command, first differing frame and next implementation step. The draft comparison command exits 1 for differences or timeline warnings and 2 for execution errors. A clean standalone comparison still requires transformed stage, export, navigation and device checks before promotion.

### Nine-effect batch

Round 1 produced three editable drafts. [Damage Number](migration/damage-number.md) and [Sleep](migration/sleep.md) passed isolated transformed playback. [Blinds](migration/blinds.md) still needs accurate slat boundaries and dust. All remain outside the verified library.

### Offline shade conversion

The [compiler and validation guide](migration/translator/README.md) covers eight converted layers in seven effects. Four existing recipes now use generated fields and matched 504 standalone and 672 staged frames. Clouds, Hologram and Energy Core have partial projects only. Keep the verified total unchanged until complete new recipes pass the integration checks.

[Preview 0.68.0 build 124](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/53312823375) passed 309 editor tests, phone checks and Android 15 launch. The four generated fields in the signed package passed 672 staged frames and eight exports. See [signed APK checksums](SHA256SUMS).
