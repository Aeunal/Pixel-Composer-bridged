# Editable PixelFX curriculum

Goal: users and the in-app assistant can build, inspect and change the mechanisms behind an effect. Keep the bundled [PixelFX reference](https://github.com/patch-gg/pixelfx/tree/5294518ce7c72e48b6100a744596e0acf57f2826) and its notices intact. Existing stage files and graphs must keep rendering the same way. Use this document for handoffs. Update the checkboxes and evidence with each release.

## Milestones in dependency order

- [x] **1. Pixel coordinates and attachment points.** Support pixel-addressable graph geometry alongside the existing percentage controls. Define a project origin and named points in local pixels. Expose them to chat, persist them across save, export and graph embedding, and let stage clips rotate, mirror and scale around them. Make it possible to attach one layer to a point on another, including moving joints. Test asymmetric origins, odd sizes, offsets, mirroring, playback, seek, undo, export and legacy placement.
- [ ] **2. Mathematical fields and reusable subgraphs.** Give a bounded graph of arithmetic, trigonometry, comparisons, palette sampling, noise and local pixel coordinates access to time, seed and typed inputs. Support inspectable, reusable groups with explicit ports. Bound work and nesting, reject cycles, avoid executing imported scripts. Test CPU parity, determinism and device budgets.
- [ ] **3. Additive light.** Carry color and emitted light separately through composition. Include radial and segment falloff, independent intensity, clamping and transparency. Compare over transparent, light and dark backgrounds.
- [ ] **4. Particle behavior.** Reproducible emission, stable particle IDs, independent random streams, lifetimes, motion, oscillation, color, size, visibility and illumination. Inspect a particle by ID. Validate seeks, loop phase and edits to seed, length and rate.
- [ ] **5. Live input and recording.** Sample pointer, pen pressure where supported, position, speed and direction. Record time-stamped paths and support replay, smoothing, distance sampling and world-space trails. Distinguish moving a rigid local effect from following historical positions. Require deterministic export after recording.
- [ ] **6. Coverage and visual regression.** Trace original operations and helpers. Map each to exact, approximate, missing or blocked, with evidence. Compare individual layers and full frames for color, alpha, light, spatial error, temporal changes, loop seams, transformations and parameter sweeps. Budget memory and frame time on phones. Expose failures and differences to the assistant.
- [ ] **7. Reconstruct and teach.** Start with Laser Bolt and progress through diverse families before expanding to all 244. Retain Original, Editable and synchronized Compare views. Index verified graphs by technique, with reusable components, parameter semantics, editable examples, provenance, measured results and known gaps. Publish coverage per effect. A runtime wrapper or flattened sprite does not qualify as an editable reconstruction.

## Progress and next handoff

[Preview 0.32.0, build 77](https://github.com/Aeunal/Pixel-Composer-bridged/actions/runs/52685050201) completed milestone 1. See [Pivots and attachments](STAGES.md#pivots-and-attachments). The graph now has pixel_line, pixel_shape and named point metadata. AI operations can set and remove graph points. The stage editor handles layer links and animated hand, ankle, head, chest and pelvis targets. Existing projects default to Center. Stage scrubbing now preserves the requested frame when pausing.

Run the Node suite from the repository root. The attachment tests compare all 72 individual default Laser Bolt dash line calls to PixelFX, check graph metadata and undo, and exercise the moving hand, mirroring, rotation, scale and backward seeks. The phone test covers point creation, attachment controls, scrub, layer order and reload. The packaged renderer also passed 488 normal and mirrored origin checks and 1,022 finite joint checks. Matching the isolated dashes does not establish whole-bolt parity.

Next work starts with milestone 2. Build a small reusable field for the tapered body in laser-bolt.js, including distance, changing width, band thresholds and phase. Compare the isolated shade pass on all 15 frames before combining it with other components. Keep core rendering, graph inspection, parameter editing, sampling, undo and independent project export in scope. Continue to mark the original experiment unverified.

## First benchmark

[Laser Bolt](assets/pixelfx/src/fx/projectiles/laser-bolt.js) uses 128 × 32 pixels, origin (108, 16), 15 frames at 30 fps, default length 40 and seed 2. Its tail is local to the projectile. For the same phase and placement, two different motion histories must produce the same original bolt. Test a curved finger trail separately.

The initial 32-node experiment sampled dashes and approximated the body, tip and light. Its 87.2% silhouette intersection over union (alpha > 200) did not capture missing spiral sparks, banded shading, glow or flicker. Keep it out of the verified examples. Reference calls over 15 frames: 72 lines, 80 radial glows, 15 shade passes, 315 dots, 347 sparkle pixels and 15 segment glows. A call count is a diagnostic, never a visual pass criterion.

For each reconstruction, document the source revision and options, inventory the draw calls and helpers, test isolated components, then run full animation comparisons. Change palette, length, seed, orientation, position, scale and playback rate on both implementations. Record unexplained differences and avoid silent substitutions. Preserve accepted desktop sample results and rerun the Android suite before delivery.

## Baseline

Preview 0.31.0 includes 244 authored origins, 228 away from the canvas center, 73 performed actions and 132 effect factories. The general compositor rotates clips about their centers. Keep that behavior for files without explicit pivot data.
