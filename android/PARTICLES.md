# Particle graphs in Preview 0.35.0

## Try a character attack

Open [Attack Lab](examples/Attack-Lab.pcm.json) through **Assets → Open file**. Play once or scrub from the charge to the flash. Lightning call is a bundled PixelFX performance. Storm Hand is a separate native graph. Its origin follows the near hand for the first 54 frames of the 90-frame scene at 30 fps.

1. Select **Storm Hand → Graph inputs**. Change `sparks` for the number of burst particles, `force` for their launch speed and `seed` for a different arrangement. Keep the seed fixed when comparing two speeds.
2. Choose a node in the same tab to tune its static settings. Try changing the light on **Particle paint**. The clip owns a copy of the graph. Undo or reopen the show to check your saved values.
3. In **Transform**, inspect the graph's **Pivot**, the layer it follows and the **Near hand** point. The whole effect moves in the hand's coordinate system. Released sparks still move with the hand. World-space trails need a history of past positions.
4. Open [Storm Hand](examples/Storm-Hand.pcm.json) separately for its complete 15-node graph. Edit keys, expressions and rules there. The clip panel exposes scalar integer variables and supported static native settings. It leaves animated and expression-driven fields under graph control.

## Elliptical bands

Open [Loot Beam](examples/Loot-Beam.pcm.json) and change `ringReach` to move the floor waves and their two end lights together. The **Far** arc renders behind the sword and the **Near** arc in front. On a device limited to 32 nodes, open the slideshow template and edit its rear and front layers separately.

Connect **Elliptical bands** to an emitter or particle rule. Use **Both** for a complete ring. Radius and thickness use tenths of a pixel. Vertical scale at 100% draws a circle. A particle rule can multiply the radius with `scale`, set thickness in pixels with `velocity` and choose the hot edge with `index = 1`.

## Inspect a moving trail

Open **Assets → Laser Bolt · Particle graph** or [the project file](examples/Laser-Bolt.pcm.json). Select the output or a particle node and tap **Inspect particles**. Pick **Cooling dashes**, frame 1, ID 0. Scrub to see age, local and canvas positions, velocity, color, emitted light and individual rule values. A live particle can be hidden by a rule. Copy 0 is the newest live occurrence of that ID. Older overlapping occurrences have higher copy numbers.

The graph shares `beamLength` and `trailSeed` across nodes. Inspect the painted dashes at node 20 and the spiral sparks at node 23. Select rule 19 and choose **Edit particle rule** to trace the dash endpoints. The body, glint and light sources remain separately editable. The earlier light study is useful to isolate the stationary passes.

## Paint glints and moving light

Use **Spark** for a white center with palette arms and a separately tinted halo. **Glint** adds dim tips and a white heart when the rounded arm length is positive. Its halo follows the snapped center and grows with its arms. **Light** emits the selected palette color at the continuous particle position. Multiply light reach by the rule's `scale` and light intensity by `glow`. Start from [Whirlpool](examples/Whirlpool.pcm.json) or [Coin Spin](examples/Coin-Spin.pcm.json) and inspect the particle rules.

## Build an emitter

Start with **Particle emitter → Particle motion → Particle paint**. For a one-shot spray, choose Burst, 32 particles, 350 ms life, 150 ms extra life, a direction of −90°, spread of 80° and a speed of 70 px/s. Set paint to Streak and increase Fade. Add a Light pass after paint to tune the composite. Motion and rules are optional. Chain either between the emitter and paint. Paint produces an image for blending.

| Schedule | Behavior |
| --- | --- |
| Beat | Equal birth intervals over a repeating period. |
| Cycle | Seeded birth offsets over a repeating period. |
| Stream | One particle at a time at the chosen rate until the count is exhausted. |
| Burst | All particles start together. |
| Array | Persistent indexed points after Start. The period supplies the reference lifetime. |

Start, period, life and extra life use milliseconds. Period 0 uses the timeline duration. At Start 0, repeating schedules include particles from prior periods to make a continuous loop. Use a period that divides the timeline for a seamless repeat and check any animated inputs as well. Each emitter supports 1–512 IDs and at most 1,024 simultaneous instances including overlaps.

Motion evaluates the trajectory at the sampled age. Positive Y points down. Drag is linear, with the displayed value divided by 100. Drift adds horizontal speed and Sway adds horizontal oscillation over the lifetime. A jump to a frame gives the same state as sequential playback. Changing a motion parameter recalculates the trajectory at that frame. There is no accumulated simulation.

Paint supports Pixel, Line, Streak, Disc and Cross. Line uses the endpoint offset. Streak points back along velocity. The four colors span successive quarters of a lifetime. Opacity uses ordered dithering. Light is independent of opacity, so fade glow explicitly when needed. Visible cells use integer coordinates while light retains subpixel position.

## Rules and chat

Particle rule uses the bounded [field language](FIELDS.md). Choose a preset or write one assignment per line. For a shrinking wave that fades with age, try

```text
dy = sin(tau*rate*progress + r0*tau)*amount
scale = 1-progress*0.6
alpha = 1-progress
glow = 1-progress
```

- Inputs include `id copy count seed x y vx vy age life progress frame frames fps time phase w h ox oy size rate width amount pi tau` and `r0` through `r7`. Age, life and time use seconds. Progress is age divided by life. Phase is frame divided by frame count.
- Random values depend on seed, particle ID and stream. Use different streams for independent variation. Repeating copies share their ID's draws.
- `dx dy` add local displacement. `speedX speedY` replace instantaneous velocity. `endX endY` set line offsets. `visible` gates drawing. `index` selects color 0–3. `alpha scale glow` multiply existing values.
- Chat can call `probe_particle` with `{"frame":0,"node_id":20,"particle_id":0}`, stage `{"op":"variable","key":"beamLength","value":60}`, then probe the same ID before committing. The `field` operation also edits particle rules. A scripted tool test covers this transaction and undo.

## Verification

Run `node --test android/tests/particle.test.cjs` from the repository root. The [test](tests/particle.test.cjs) renders the bundled PixelFX projectile and the native graph at 128 × 32, origin (108, 16), 30 fps. It compares base RGBA, emission and final RGBA for 15 frames at lengths 20, 40, 56 and 80 with seeds 2, 7 and 42. All 180 cases matched byte for byte. The test also checks seeking. This covers a stationary origin and those inputs. Arbitrary backgrounds, motion paths and the other catalog entries need their own comparisons.

[Roadmap](PIXELFX-ROADMAP.md) · [PixelFX license](assets/pixelfx/LICENSE)

## Repeat particles

Insert **Repeat particles** before a rule to give each live point a group of copies. The copies share birth time and random draws. For N copies the new copy number is the old one times N plus the index within the group. Use `copy % N` to position the parts independently. The limit is 1,024 live points including overlapping cycles and animated copy counts. In [Heart Pickup](examples/Heart-Pickup.pcm.json), the glow branches off before the grid so only one light follows each miniature heart.

## Arc flight and radial fans

[Collect Burst](examples/Collect-Burst.pcm.json) runs **Arc flight** from each particle’s birth in 1/120 second steps. A rule can supply `bearing` (radians), `velocity` (px/s) and `turnRate` (rad/s). `lagTicks` stops replay early for a trailing copy. Turn decay reduces the angular velocity over time. Gravity adds vertical drift and Rebound controls speed after floor contact. Keep each evaluation within 240,000 integration steps. Use World particles to retain an emitter’s location at birth on a moving stage layer. Bend trail remains a separate deformation.

[Impact Frame](examples/Impact-Frame.pcm.json) uses **Radial fan**. Feed it an Array in sector order. The first particle sets the center. Each item controls its angle with `bearing`, inner offset with `endX`, width with `scale` and color with `index`. Each pixel checks the local sector and its two neighbors. The field operator `rngAt(seed,index)` returns a stable draw from a zero-based sequence, including when seeking backward.

## Indexed particles and soft volumes

**Indexed particles** paints one pixel per point. Set index between 0 and 7 and use alpha for ordered dithering. **Particle paint → Light segment** draws just the light between the particle and its endX/endY offsets.

**Particle volume** merges overlapping spheres into a single surface. Each particle supplies position, scale, alpha and brightness. Radius is in tenths of a pixel before scaling. Each puff is capped at 32 px. Adjust density and opacity separately, then try blur and surface light to reveal the individual crowns. The [Bullet Tracer](examples/Bullet-Tracer.pcm.json) graph uses a volume for its smoke and indexed particles for the cooling streak.

## Tapered strokes

A rule's bearing in radians directs each stroke. Set velocity to override the length in pixels and scale to vary its width. Use inner radius to leave a gap at the root. Adjust spine and rim widths, taper, fade start, tip gain and five colors in **Tapered strokes**. The [Sunburst](examples/Sunburst.pcm.json) example uses an even angular array and a separate **Light segment** pass.

## Polar strokes

Set bearing in radians, velocity for length and turnRate for curl. At distance d the angle is bearing + turnRate × d². The stroke starts at the selected offset and ends at the selected length or when it enters the stop radius around the emitter. Samples are half a pixel apart. Three colors and a separate dither fade let you control the transition to the tip.

In [Eclipse](examples/Eclipse.pcm.json), **Light mask** removes the emission under the moon's matte. Its other input keeps its original paint and alpha. Invert the matte to block light outside a shape.

## Parametric plot

Connect an emitter or particle rule to **Parametric plot**. Choose **Edit plot formula**. For each incoming particle the plot evaluates a curve in order, using `progress = i / count` from sample zero through count minus one. **Samples** sets the count unless the upstream rule supplies `velocity`. It is rounded up and clamped to 0–4,096. The plot stops at two million units of formula work. Use fewer samples or simplify the expression if a project exceeds this budget.

Use `dx` and `dy` to move from the incoming position. `index` selects a color, `alpha` sets dithered coverage and `glow` adds light at the sample. A later sample may repaint the pixel while its light continues to accumulate. The original particle ID, copy, age and velocity components remain available.

In [Ripples](examples/Ripples.pcm.json), select **Near crests**. Change the sine term in `dy` to adjust the near arc separately. The preceding rule sets each radius and the number of points needed to draw it. **Four swells** uses `exp` in a field to calculate the slope before blending the highlights over translucent water. The seeded breakup follows the original accumulated clock even where the wrapped birth time rounds to a full period.

## Floor collision

Connect a **Particle rule** to **Floor collision**. Set initial position with `dx` and `dy`, velocity in pixels per second with `speedX` and `speedY`, and optional `delaySeconds` and `lifeSeconds`. Set the emitter lifetime long enough to include both. A delayed particle waits before it begins losing life. Downstream rules can use the new velocity, age and progress.

At each fixed step gravity acts first, then horizontal and vertical damping, then translation and floor contact. Rebound needs enough downward speed and a successful chance draw. Otherwise the particle stops and the remaining lifetime is capped. Contact offset avoids leaving the particle inside the floor. The simulator reconstructs from launch on every seek, in reverse birth order within each tick. The chain budget is 240,000 steps. **Random draws skipped** starts the collision stream after the launch draws.

In [Hit Spark](examples/Hit-Spark.pcm.json), nine sparks and six chips launch in two bursts. Both use 120 steps per second. The chips start collision draws at index 80. The rays and flash use local arrays. With **World particles** enabled the bursts use their own birth positions as the layer moves. Existing Fixed, Face travel and Bend trail modes are unchanged. Floor coordinates remain local to the graph.

[Parry](examples/Parry.pcm.json) uses the same spark and rebound controls as Hit Spark. For rising stars, the rule sets `accelY = -5` in pixels per second squared. The simulator adds this acceleration alongside vertical drag, after applying gravity. Keeping these two force calculations separate preserves the original subpixel light positions.

## Drift, volume lighting and sliding

**Particle drift** applies turning, lift and two independently adjustable wind waves at 120 Hz. Use a rule before it to vary `lifeSeconds`, `delaySeconds`, `speedX`, `speedY`, `dragRate`, `turnRate`, `accelY` and `swayPhase`. A delay holds the particle at its spawn position while wind time advances. A rule after it can fade density using `alpha`, change radius with `scale`, and use `warmth` to blend the volume's normal and warm palettes. A zero warmth leaves the original shading intact.

**Bounce and slide** calculates contact times under constant gravity. Use `bearing` for the initial angle in radians and `turnRate` for spin. Adjust horizontal and angular retention independently. When the rebound speed drops below the threshold the particle settles horizontally and friction slows the slide. Rules can read `rotation` and `hitAge` (seconds since contact, initially −1) for orientation and impact highlights.

## Merge lobes

Use an Array or Burst and a Particle rule to arrange petals. Set `dx` and `dy` for the base, `bearing` for direction in radians, `velocity` for length in pixels, `scale` for width and `rampMix` for the core fraction. Zero length makes a disc. The first visible particle chooses the starting color with `index` (0–8) and adds `swayPhase` to the edge noise seed. The four consecutive colors mark the core, inner band, body and outline of the combined shape. Work is limited to two million particle and pixel combinations per surface.

[Pistol shot](examples/Pistol-shot.pcm.json) uses a short burst and two color groups for the first and second flash. Its formula uses `seedHash` to derive a second random stream from a single random draw. Change the spike length or ray probabilities without changing the following smoke or brass.

## Step clock

**Timeline** is the default for existing emitters. **120 Hz substeps** accumulates four increments per frame at 30 fps. This changes the `stepTime` input of rules and plots and the clock used for a one-shot bounce and slide. Birth schedules still use timeline seconds. In [Shotgun blast](examples/Shotgun-blast.pcm.json), twelve simulation steps land just below the 100 ms flash cutoff. The third color ramp is therefore still visible on frame 3 (zero based).

[SMG burst](examples/SMG-burst.pcm.json) uses the Beat schedule for twelve shots per second. Each shot's ID and each repeated particle's copy number enter `mixSeed(hash,salt)` before a random draw. Overlapping generations share that shot's shape across the loop. The largest `rimScale` of the visible lobes controls the edge noise amplitude so a shrinking flash can have a smoother edge.

## Particle metaballs and timed arrays

The Particle metaballs node combines the density of nearby points. Set each radius with `scale`, the color cap with `brightness` and inner heat with `coreStrength`. Raising the edge threshold separates nearby drops. Inner, Pale and Hot change the highlighted bands. Clip from X bounds the tail in local coordinates. The renderer limits the product of the covered rectangle and visible particle count to four million.

[Plasma shot](examples/Plasma-shot.pcm.json) uses **Timed array** to keep the head attached while droplets detach. Select a slideshow layer, enable **World particles** and choose Fixed or Face travel. A rule's `worldAge` measures elapsed seconds since release. A negative or omitted value keeps the point local. The drop and light use the same age, so they retain the same release position while the layer moves. An ordinary Array stays local, and Bend trail still deforms the painted image.

## Distance emission

Select the source ID in a burst and give it an initial velocity. Distance emission replaces that point with particles along its ballistic flight. All other IDs pass through. Travel sets spacing in hundredths of a pixel. Emission ends at the chosen time. Within each step a seeded draw picks the position, even when the X limits exclude it. Each accepted birth reserves the configured number of following draws. Read `randStart` with `rngAt(seed,randStart)` and `bornTime` in seconds in a downstream rule.

[Cannonball](examples/Cannonball.pcm.json) combines 34 initial puffs with smoke emitted every two pixels by ID 34. Each wisp inherits velocity before the rule scales it back. The simulation replays from launch on every seek with limits of 1,024 live points and 240,000 steps and emission opportunities.

Bubbles uses the optional second surface input on Parametric plot to blend individual samples over earlier layers in order. Use `blendAlpha` for translucent coverage. Particle expressions allow 256 expanded operations and plots retain the two million work limit.

### Particle Disc

Connect a surface and a particle stream. Each disc uses scale as radius, alpha as coverage and rampMix to interpolate the two colors. Discs composite in birth order, retaining the separate lighting buffer. See [Ricochet](examples/Ricochet.pcm.json).
