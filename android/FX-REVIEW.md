# PixelFX comparison

## Inspect a draft on a phone

Open **Assets → Compare PixelFX** or choose **Compare PixelFX** on the output node. Search for **Laser bolt** and use **Open editable copy** to start from the verified example. Reopen the comparison to check any change. The PixelFX gallery still opens performances and has separate **Verified graphs** and **Reference only** filters.

1. Choose an effect by name, category, tag, painter operation or imported helper. The reference is the bundled raw effect at its authored size and 30 fps. The reference excludes the rig performance, stage backdrop and camera shake. **Source and coverage** lists the observed operations, imports, child effects and potential graph nodes.
2. Choose the graph output or an intermediate layer. A layer is compared to the complete reference, which helps isolate its contribution. Scrub the synchronized views and switch among Final, Base, Light and Alpha. The difference view uses pink for less coverage, cyan for more coverage and yellow for color differences at equal coverage. The Light view compares RGB on black.
3. Tap **Check all frames**. Tap a failing pass to jump to its worst frame by mean absolute channel error (MAE). The peak coordinate points to the largest single-channel error at the current frame. An animated effect can have a visible transition at the loop boundary. Compare the graph's last-to-first change with the reference's change before diagnosing a broken loop.
4. Close the comparison and adjust one parameter. Repeat on the same node and frame. The scan and scrubber leave the project and its undo history untouched. Opening a copy creates a separate project.

A verified example badge applies to the shipped recipe and tested parameters. Each comparison measures the current draft independently. A single still, a visually similar final composite with different light, or a matching crop is insufficient to certify a graph.

## Verified recipes

| Example | Graph technique | Measured reference |
| --- | --- | --- |
| [Halo](examples/Halo.pcm.json) | 24 nodes. Choose Open effect only for a fixed head profile. Live pose reactions still use PixelFX. | [Source](assets/pixelfx/src/fx/holy/halo.js), 60 frames, seeds 5, 7 and 42 |
| [Water Jet](examples/Water-Jet.pcm.json) | 24 nodes. Edit jet length, flow, spray, mist and lighting. | [Source](assets/pixelfx/src/fx/water/water-jet.js), 30 frames, seeds 3, 7 and 42 |
| [Ricochet](examples/Ricochet.pcm.json) | 49 nodes. Edit dust, sparks, surface tint, skid and tracer. | [Source](assets/pixelfx/src/fx/impacts/ricochet.js), 33 frames, seeds 8, 7 and 42 |
| [Bubbles](examples/Bubbles.pcm.json) | 39 nodes. Edit the vent, shafts, translucent bubble rims, drift and pops separately. | [Source](assets/pixelfx/src/fx/water/bubbles.js), 120 frames, seeds 4, 7 and 42 |
| [Rocket](examples/Rocket.pcm.json) | 48 nodes. Edit hull and paint stamps, exhaust diamonds, drifting gas, sparks and nozzle lighting separately. | [Source](assets/pixelfx/src/fx/projectiles/rocket.js), 36 frames, seeds 5, 7 and 42 |
| [Cannonball](examples/Cannonball.pcm.json) | 50 nodes. Edit the iron ball, crescent, clipped flare, wadding, smoke lobes and distance-based trail. | [Source](assets/pixelfx/src/fx/projectiles/cannonball.js), 114 frames, seeds 4, 7 and 42 |
| [Plasma shot](examples/Plasma-shot.pcm.json) | 42 nodes. Edit the churning knots, molten neck, droplets, corona, streaks and lighting. Timed array detaches droplets and their lights in World particles mode. | [Source](assets/pixelfx/src/fx/projectiles/plasma-shot.js), 24 frames, seeds 3, 7 and 42 |
| [SMG burst](examples/SMG-burst.pcm.json) | 34 nodes. Twelve overlapping shots have separate per-shot random streams, casing flights, haze, streaks and flashes. | [Source](assets/pixelfx/src/fx/projectiles/muzzle-smg.js), 30 frames, seeds 6, 7 and 42 |
| [Shotgun blast](examples/Shotgun-blast.pcm.json) | 49 nodes. Edit the delayed shell, three flare ramps, spread of ten pellets, powder, rolling smoke and independent lights. | [Source](assets/pixelfx/src/fx/projectiles/muzzle-shotgun.js), 96 frames, seeds 5, 7 and 42 |
| [Pistol shot](examples/Pistol-shot.pcm.json) | 41 nodes. Edit the smoke curl, warm and cool ramps, brass spin and slide, flame lobes, flying grains, spark streaks and light separately. | [Source](assets/pixelfx/src/fx/projectiles/muzzle-pistol.js), 54 frames, seeds 3, 7 and 42 |
| [Parry](examples/Parry.pcm.json) | 48 nodes. Change the blade angle formulas, widening arcs, launch velocities, friction or rising-star lift. | [Source](assets/pixelfx/src/fx/impacts/parry.js), 30 frames, seeds 11, 7 and 42 |
| [Hit Spark](examples/Hit-Spark.pcm.json) | 32 nodes. Edit the launch cone, delay, drag, collisions and taper. Fractional aim uses thousandths of a radian. Finer settings retain the source. | [Source](assets/pixelfx/src/fx/impacts/hit-spark.js), 15 frames, seeds 4, 7 and 42 |
| [Drip](examples/Drip.pcm.json) | 39 nodes. Toggle Show stone or change the drop height. The puddle, two wavefronts, pinched neck, drop, rebound and light are editable. | [Source](assets/pixelfx/src/fx/water/drip.js), 48 frames, seeds 1, 7 and 42 |
| [Ripples](examples/Ripples.pcm.json) | 28 nodes. Change the spread and vertical scale, then edit the surface slope, arc formulas or glint path separately. | [Source](assets/pixelfx/src/fx/water/ripples.js), 60 frames, seeds 2, 7 and 42 |
| [Loot Beam](examples/Loot-Beam.pcm.json) | 53 nodes. Adjust beamHeight, floorWidth and ringReach. Edit the grip, guard and blade as separate pixel stamps. | [Source](assets/pixelfx/src/fx/pickups/loot-beam.js), 72 frames, seeds 4, 7 and 42 |
| [Crystal Shard](examples/Crystal-Shard.pcm.json) | 55 nodes. Edit the 22 cutting planes and 11 projected fracture segments, then change the orbit or light pulse. | [Source](assets/pixelfx/src/fx/pickups/crystal-shard.js), 96 frames, seeds 8, 7 and 42 |
| [Potion](examples/Potion.pcm.json) | 33 nodes. Use tiltPct and sloshPct to vary the glass rotation and liquid motion separately. The bubbles pop where they meet the surface. | [Source](assets/pixelfx/src/fx/pickups/potion.js), 72 frames, seeds 5, 7 and 42 |
| [Power Star](examples/Power-Star.pcm.json) | 35 nodes. Adjust rockPct and swellPct or edit the beveled face, alternating rays and spinning sparks independently. | [Source](assets/pixelfx/src/fx/pickups/power-star.js), 48 frames, seeds 9, 7 and 42 |
| [Eclipse](examples/Eclipse.pcm.json) | 35 nodes. Adjust moonPx, beadAngle or streamCount. Compare light before and after the mask. | [Source](assets/pixelfx/src/fx/shadow/eclipse.js), 120 frames, seeds 3, 7 and 42 |
| [Key Glint](examples/Key-Glint.pcm.json) | 32 nodes. Edit tiltPct, rockPct, the key profile, spark trajectory or the glint timing. | [Source](assets/pixelfx/src/fx/pickups/key-glint.js), 60 frames, seeds 7, 17 and 42 |
| [Sunburst](examples/Sunburst.pcm.json) | 31 nodes. Adjust sunRays and the long and short lengths or edit the edge and spine colors independently. | [Source](assets/pixelfx/src/fx/holy/sunburst.js), 120 frames, seeds 3, 7 and 42 |
| [Bullet Tracer](examples/Bullet-Tracer.pcm.json) | 27 nodes. Change traceLength, traceSpeed and the smoke volume controls. | [Source](assets/pixelfx/src/fx/projectiles/bullet-tracer.js), 18 frames, seeds 4, 7 and 42 |
| [Arrow](examples/Arrow.pcm.json) | 19 nodes. Repaint individual feather poses or edit the wind, steel and wood separately. | [Source](assets/pixelfx/src/fx/projectiles/arrow.js), 18 frames, seeds 3, 7 and 42 |
| [Energy Disc](examples/Energy-Disc.pcm.json) | 26 nodes. Adjust discRadius, discTeeth and discSpeed or change the path of the sparks. | [Source](assets/pixelfx/src/fx/projectiles/energy-disc.js), 15 frames, seeds 5, 7 and 42 |
| [Collect Burst](examples/Collect-Burst.pcm.json) | 21 nodes. Adjust starSpeed, burstDrag or floorPx and inspect the earlier taps on each curved trajectory. | [Source](assets/pixelfx/src/fx/pickups/collect-burst.js), 41 frames, seeds 3, 7 and 42 |
| [Impact Frame](examples/Impact-Frame.pcm.json) | 7 nodes. Edit rayCount, stretchPct, paper and ink. The final frame is clear. | [Source](assets/pixelfx/src/fx/impacts/impact-frame.js), 9 frames, seeds 19, 7 and 42 |
| [Gem Spin](examples/Gem-Spin.pcm.json) | 27 nodes. Change cutTenths, spinDegrees or the light direction and inspect the edge filter. | [Source](assets/pixelfx/src/fx/pickups/gem-spin.js), 72 frames, seeds 6, 7 and 42 |
| [Heart Pickup](examples/Heart-Pickup.pcm.json) | 22 nodes. Shape the double beat with echoPct and heartTenths. Edit the miniature hearts in Heart pixels. | [Source](assets/pixelfx/src/fx/pickups/heart-pickup.js), 36 frames, seeds 4, 7 and 42 |
| [XP Orb](examples/XP-Orb.pcm.json) | 27 nodes. Edit orbitPx, liftPx, hoverPx and tailCentisec for the flight and taper. Inspect Released flecks to follow each birth and drift. | [Source](assets/pixelfx/src/fx/pickups/xp-orb.js), 54 frames, seeds 2, 7 and 42 |
| [Whirlpool](examples/Whirlpool.pcm.json) | 13 nodes. A log spiral drives a translucent water field. Cycle emitters place foam streaks and sparks. Array particles supply three fractional lights. | [Water source](assets/pixelfx/src/fx/water/whirlpool.js), 90 frames, seeds 5, 7 and 42 |
| [Coin Spin](examples/Coin-Spin.pcm.json) | 16 nodes. The embossed face, reeded edge, four-neighbor outline, flash, light, twinkles and dithered shadow are editable. | [Pickup source](assets/pixelfx/src/fx/pickups/coin-spin.js) and [shared helpers](assets/pixelfx/src/fx/pickups/_lib.js), 48 frames, seeds 3, 7 and 42 |
| [Laser Bolt](examples/Laser-Bolt.pcm.json) | 20 nodes. Tapered body, cooling dashes, spiral sparks and segmented light. | [Projectile source](assets/pixelfx/src/fx/projectiles/laser-bolt.js), 15 frames, four lengths and three seeds |

The listed settings match all four passes over 5,397 frames at 30 fps. A further 1,754 frames use custom colors, seed 93 and reverse playback. Scrambled playback adds 30 frames for Energy Disc, 54 for Bullet Tracer, 240 for Sunburst, 96 for Drip, 45 for Hit Spark, 60 for Parry, 108 for Pistol shot, 192 for Shotgun blast, 60 for SMG burst, 48 for Plasma shot, 228 for Cannonball and 72 for Rocket, including both control extremes. The bundled [MIT license](assets/pixelfx/LICENSE) and [notices](assets/pixelfx/NOTICE.md) cover Patch and Hugo Duprez's Sprite Fusion contributions. Keep these credits with redistributed recipes.

- **Shape a vortex.** Begin at `waterRadius` 60 px. Reduce it to 46 and inspect how the foam and lights move together. Change `squashPct` for vertical scale, `twistTenths` for winding, and `eyePct` for the opening. Higher winding wraps the arms more tightly. Probe the field's `rho`, `wall` and `strength` values before changing a threshold.
- **Light a rotating pickup.** Increase `hoverPx` to raise the coin above the floor. `bobPx` controls oscillation amplitude. `coinRadius` and `thickness` affect the visible face and edge. The brightest column is estimated by evaluating the adjacent pixel centers around the ideal reflection direction. The graph can inspect and scale this flash independently. The separate shadow and front in a slideshow have independent controls. Open the complete example for a whole-effect comparison.
- **Check changes.** Compare one variable at a time. New shapes, palettes and custom rates may intentionally differ from the authored effect. Keep the original player available for regression checks.

Run `node --test android/tests/migration.test.cjs` for raw frames and the individual coin passes. With `@napi-rs/canvas`, run `node android/tests/fx-stages.cjs` to compare each native template to the same scene using reference passes, then repeat with effect-only layers at 125% scale, mirrored at 24 fps or rotated 32° at 60 fps. A fourth run checks a transparent background and custom palette, including GIF and sprite-sheet bytes after seeking. This test compares the same layer layout on both sides. It does not certify equivalence between a separated scene and a combined rig.

## What the checks mean

| Pass | Measured data |
| --- | --- |
| Base | Straight RGBA before adding light, including transparent pixels |
| Light | Separate additive RGB |
| Alpha | Final coverage alone |
| Final | Resolved straight RGBA over transparency |

The inspector aligns named Origin points at integer coordinates. If a point is absent, it aligns the upper left corners. It pads or clips to the reference viewport. It samples at the original effect's frame times, repeating a looping draft or holding the final frame of a one-shot. An incompatible size, origin, timeline, or manual time offset produces a warning and prevents a full exact result. For a flat surface the base is the rendered image and separate light is zero. A flat surface cannot recover discarded light.

The scan uses the CPU graph renderer. It releases the runner on completion or cancellation and limits its cache to the smaller of the device allowance and 8 MiB. It tracks consecutive transitions and the first and previous composite pairs without retaining a filmstrip. Timing includes CPU comparison work. It is not a phone playback benchmark.

## In-app assistant

Both tools are read-only and available with image sharing disabled. They return metadata and numeric measurements. The configured model receives this information when it calls the tools.

- `search_pixelfx` takes `query` and optional `offset` for pages of eight entries. Pass `effect_id` for defaults, dimensions, origin, rig and factory flags, helper imports, drawing counts and graph candidates. For example, search for `weather/_lib#rows` to find direct row renderers.
- `compare_pixelfx` takes `effect_id` and optional `frame`, `node_id`, `frame_offset`, `seed` and `length`. Omitting the frame checks the full reference timeline. It reads the current staged graph. A positive offset advances the draft by that many draft frames. Reference seed and length overrides apply only where supported. Laser Bolt binds `beamLength` and `trailSeed` automatically. Whirlpool binds `vortexSeed` and Coin Spin binds `coinSeed`. Recipes bind seed, incoming palettes and their supported numeric options, including line count for Impact Frame. Unbound options retain their defaults.

An example request is “Compare my Laser Bolt with the original, tell me the first pass that differs, and inspect the worst pixel before editing.” The response can name the reference frame, corresponding draft frame, affected rectangle, peak pixel, channel values, error magnitude and worst motion discrepancy. A simulated model turn checks that it can measure, edit, verify and correct a staged light change.

## Coverage and reproducibility

The source is the [bundled MIT reference](assets/pixelfx/ORIGIN.txt). Its files remain unmodified. Regenerate or verify the inventory from the repository root with Node 22 or newer.

```sh
node android/tests/audit-fx.cjs --check
node android/tests/fx-coverage.cjs > PixelFX-Coverage.csv
node --test android/tests/fx-review.test.cjs
```

Run the audit without `--check` to regenerate [the index](assets/fx-index.js) after updating the reference. It instruments the painter in an isolated process and counts outer drawing calls over one full default timeline. Methods called inside another painter method are excluded to avoid counting implementation details twice. Import names are static dependencies. They include constants and functions that may be conditional. The inventory does not measure every branch or option combination. Weather helpers can write buffers directly. Fog has no counted painter calls and uses the rows helper.

| Inventory item | Count |
| --- | ---: |
| Reference effects | 244 |
| Default frames | 21,912 |
| Distinct observed painter operations | 28 |
| Effects with a separate back pass | 161 |
| Effect factories | 132 |
| Loops | 108 |
| Character performances | 73 |
| Effects with a child effect import | 12 |
| Effects with an unmapped painter operation | 26 |
| Full native examples verified | 32 |

A candidate suggests a starting point for a graph. It is not a proven substitution. Operations with no mapped route are sprite, measure, text, mask and outline. Effects sharing multiple gaps count once in the total of 26. The other references may still need simulation, custom math, exact dither, draw order or other work. Runtime dependencies such as particle pools and action chains require separate investigation.

The Laser Bolt regression suite checks 15 frames, four lengths and three seeds. Intentional faults remove the spiral sparks, disable one light, shift the pivot by one pixel and advance the draft by one frame. The first changes base and final output. The second changes light, alpha and final output. The spatial and timing changes affect all four passes.

The optional [transform test](tests/fx-transform.cjs) needs `@napi-rs/canvas` available to Node. Run `node android/tests/fx-transform.cjs` to compare the saved graph to independently placed source frames over a dark backdrop. Its 64 cases combine a moving Origin, two mirror states, four right-angle rotations, two scales and four non-sequential frames. The stage trail brush is disabled for this rigid projectile check.

## Checking a batch of recipes

Run the stage comparisons from the repository root. For example, this checks two recipes against the original layers, including mirror, rotation, transparency, seeks, GIF and sheet encoding.

```sh
node android/tests/fx-stages.cjs android/assets projectiles/arrow impacts/hit-spark
```

Use the extracted APK assets directory in place of `android/assets` to verify a package. Omit the IDs for a full run. Unknown IDs fail the run. Run the migration tests separately for the four pixel channels, source inputs and seed variations.

### Parallel migration checks

Run `node android/tests/fx-stages.cjs android/assets water/bubbles impacts/ricochet water/water-jet holy/halo` with `@napi-rs/canvas` installed. Omit the IDs to check every verified example. Each mode saves reference pixels during forward playback and checks eight shuffled seeks against them, including repeated first and last frames. This catches state errors that can disappear during a later export. The four examples passed 972 staged frames, 128 seeks and eight byte-for-byte export comparisons. The posed Halo test separately checks 60 frames with the original actor renderer enabled.
