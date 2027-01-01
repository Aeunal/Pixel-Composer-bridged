# Layered PixelFX and pivot motion

## Three ways to use an effect

- **Assets → PixelFX · Slideshow templates** opens a separate slideshow with the selected performance. Try **Fireball throw**. The background, floor, dummy and character each have a track. Charge starts at frame 16, the projectile at 42 and both explosion passes at 55. These numbers use zero-based project frames at 30 fps.
- **Layers → PixelFX** adds just the effect at the playhead. The same rule applies to saved PixelFX rigs selected from **Graph**. Select a PixelFX track to add available scene parts separately. Each insertion takes one undo. Layers that extend beyond 3,600 frames or a total of 40 tracks are refused as a group.
- **Assets → PixelFX · Original player** retains the original combined player. Choose **Effect → Open as slideshow** for a separate editable copy. Keep the original if you need its exact lighting and body interactions.

A template exposes each authored rear and front pass and the explicit cues in all 12 chained moves. Effects with a single draw pass can have just one spell track. A verified graph replaces a supported standalone pass in a new template or insert. Coin Spin keeps its shadow and front in separate graphs. The other passes still run in the bundled module. See [verified recipes](FX-REVIEW.md#verified-recipes) for coverage.

## Editable scenery

New supported templates use native graphs for the background and stone floor. The backdrop selector in Graph inputs replaces that layer’s graph with the selected preset. Undo recovers the previous graph. Open the graph to change mortar spacing, sky colors or the star seed. Source links stay available on saved shows. **Add scene parts** opens the library on demand when no reference effect was needed to load the project.

## Layer colors and ranges

Use **Graph inputs** on a converted layer to edit its source parameters. For example, Bullet Tracer offers speed from 260 to 910 px/s and a separate smoke palette. Each source slider has a numeric box for precise values. Extra graph variables remain editable as numbers. Values already outside the original range stay available as numbers.

The palette controls change matching color ports in the selected copy. Custom node colors, animated inputs, repainted stamp poses, node positions and connections survive a palette change. **Undo stage change** restores the entire previous layer. **Open original** still opens the settings from the original conversion.

## Open a layer source

1. Select a track in **Layers**. For an embedded graph tap **Open graph** here or in **Graph inputs**. The editor opens a separate saved working copy at the layer's local frame. Switch between the graph, Canvas, timeline and chat as usual.
2. **Apply to layer** replaces the selected snapshot in one stage undo step. It preserves timing, transform and attachments. Keep any named points used by other layers. The stage validator rejects broken attachments. **Back to slideshow** returns without replacing the snapshot. Your working copy stays in Assets. A copy is independent of the project originally inserted and other instances.
3. **Desktop graph** is available when the embedded snapshot contains desktop metadata. Use **Apply to this project**, then **Apply to layer**. Opening another project makes it a separate edit. Older snapshots that discarded the original desktop data cannot recover it automatically.
4. For PixelFX tracks, **Open original** opens a separate player project. **Back to slideshow** returns to the parent. For a chained effect, **Cue source** opens the child independently, using the captured source settings on a converted cue. Scene parts such as a character and ground come from their parent player. Their source buttons do not create artificial graphs.
5. For a supported older effect, **Open graph** allows explicit conversion by applying the copy. Unconverted effects and unsupported settings retain the player. In the standalone player **Open graph** starts a separate recipe copy using supported seed and length overrides. Custom palettes are sampled to eight stops in the native nodes. Layers with nonstandard light gain stay in the player. Changes to a graph never overwrite the bundled reference.

The return controls live in the current editing session. After Android restarts the process, reopen the saved slideshow or the working copy in Assets. Only applied edits are part of the slideshow.

## Hold a staff

Open [Depth-Orbit.pcm.json](examples/Depth-Orbit.pcm.json) via **Assets → Open file**. The staff graph defines Handle and Gem. The handle follows the near hand and the spark follows the gem.

1. For your own graph, add named attachment points in project settings before embedding it. The slideshow stores a snapshot, including those points.
2. On the inserted graph, open **Transform** and set **Pivot** to the handle. Set **Follow layer** to the character and **Follow point** to the near hand. Adjust scale and rotation. A point on the rotated staff can in turn drive a separate layer.
3. In **Depth**, set the staff to +5. The character's head, chest and pelvis are at 0, its near limbs at +10 and far limbs at −10. Adjust the four limb offsets independently. Raise the staff to +25 to see it cover the near fingers.
4. On the passing light, scrub the timeline. **Add depth key** stores the value at that position in the clip. After the first key, moving the slider writes another key. Linear interpolation moves the light from behind the character to in front. Equal Z uses track order. The 120-key limit applies per clip.

The rig splits the visible pixels of the posed figure and assigns outline pixels to the adjacent body part. This preserves the silhouette. Hidden surfaces remain hidden. Turning a character does not automatically swap the authored near and far offsets.

## Fire from a moving point

Open [Astral-Flight.pcm.json](examples/Astral-Flight.pcm.json). Select **2 · Fireball → Flight**. The charge follows the staff. At frame 42 the shot leaves the gem. At frame 54 it reaches the dummy's bullseye. The explosion follows the dummy base.

- **Set up flight** replaces ordinary follow and clears X/Y offsets. Clear any recorded path first. Choose launch and destination layers and their points. Both points can belong to one object. Change the flying object's own pivot under **Transform**. For chained shots the **Cue** pivot cancels the built-in flight before applying the guided path.
- **Timing** controls start and duration. Release is fixed at the first frame. The destination is sampled at the last frame, or at each current frame with **Track live target** enabled. Keep the endpoint layers and their parents visible at the sampled frames. A one-frame clip only displays the release. Deleting either endpoint removes the flight. Circular attachments are rejected.
- **Arc height** raises the midpoint and **Side bend** shifts it horizontally. Gravity adds a midpoint lift of gravity × duration² / 8 with duration in seconds. The initial velocity compensates for gravity to keep the same impact point. For orientation and curved tails, use Path response. Use Still motion with zero offsets for exact endpoints.
- The dotted guide belongs to the editor. The project export uses the same placements without the guide. Depth keys are independent of motion.

## Turn and bend trails

In a slideshow, select a graph or a separate PixelFX layer. Open **Path → Path response**. The same setting appears in **Flight** once a guided shot exists. To work with an original PixelFX rig, open it as a slideshow first and select just the projectile.

| Path response | Result |
| --- | --- |
| Fixed | Keeps the authored rotation. This is the default for existing files without motion settings. |
| Face travel | Turns the whole layer to follow the direction of movement. Use it for arrows, spears and other solid objects. |
| Bend trail | Keeps the head straight and curves its painted tail and light along the path behind it. Use it for fireballs, exhaust and energy bolts. |

The first time you record a stroke or set up a flight, the editor recognizes forward-facing projectiles by their source tags and origin. Arrows and lances turn as a unit. Other recognized projectiles start with a bending trail. Your explicit choice overrides this default. For an older shot such as [Astral Flight](examples/Astral-Flight.pcm.json), select **2 · Fireball** and choose **Bend trail** yourself.

### Two examples

- [Pen fireball](examples/Pen-Fireball.pcm.json) uses a synthetic figure eight with pressure variation and a short pause at the end. Tap **Path → Redraw**, then trace your own curve on the preview. Choose **Fit clip** to spread the gesture across the clip or **Even speed** to travel by distance. Select **Replay**. The optional **World trail** brush adds independent stamps. Leave it off to see only the original flame and smoke.
- [Curved flight](examples/Curved-Flight.pcm.json) uses the staff's gem and dummy's bullseye. Scrub frames 42–54 and switch between all three modes. For a freehand variation choose **Path → Draw flight**. Lifting the pen replaces the two-point motion with the recording and resets X/Y offsets. One Undo restores the original anchors and playhead. Cancelled strokes preserve the original flight.

### Tuning

Put the pivot at the head, with the tail extending left in source space. The editor selects **Cue** for chained shots and **Origin** where available when switching from a centered pivot. Use **Transform** for custom pivots, mirror and a rotation correction if the art faces another way. A positive rotation turns the artwork clockwise relative to the direction of travel.

**Rigid head px** is the straight portion behind the pivot in source pixels. Raise it to protect a longer solid body. **Tail memory ms** bounds how much previous travel is available. Pausing makes the plume recede to the head. Extra memory cannot extend the original artwork. **Tail pressure** scales the tail width with recorded pen pressure. Finger input uses full pressure. Increasing path smoothing helps with stylus jitter.

This renderer maps existing animated pixels along the travelled curve. It preserves the effect's original timing and uses nearest-neighbor sampling. It does not change the birth or velocity of individual simulated particles. For graph particles that need to stay where they were emitted, use **World particles** with **Fixed** or **Face travel**. A sharp reversal can fold a broad plume over itself. Reduce the head length, smooth the stroke or switch to rigid turning. Export excludes the editor's guides.

## Verification and limits

Run `node --test android/tests/layers.test.cjs android/tests/curves.test.cjs` from the repository root. The tests cover all 244 templates, scene-free inserts, all 12 cue lists, four destination frame rates, reverse seeks, mirrored limb masks, depth interpolation, named points, moving targets, cycles and reordering. The phone layout test also exercises the editor and undo. The curve tests check subframe turns, pen pressure, expiry, glow alignment, rotation, moving attachment points, guided shots and validation. The phone test changes the response on an existing shot, records over it, changes the memory and restores the original preview pixel for pixel. These tests do not measure sustained phone frame rates.

With the canvas dependency below, run `node android/tests/curve-export.cjs` to compare GIF and sprite sheet exports of both trail examples before and after out-of-order seeks. The optional first argument points to an alternative assets folder, for example the extracted APK assets.

For a visual baseline, install `@napi-rs/canvas@0.1.100` in a temporary Node environment. Run `node android/tests/template-compare.cjs android/assets template-errors.json` with that dependency on NODE_PATH. This compares each template to the combined rig at floor(0.35 × frame count) in native resolution with shake disabled. On 0.38.0, 65 of 244 samples matched byte for byte. Mean absolute RGBA error averaged across the 244 images was 0.104 on a 0–255 scale. The largest averages were Divine Shield (3.379), Black Hole (1.701) and Water Orb (1.029). The average includes empty pixels and is not a full-timeline fidelity score.

Independent layers composite light at their own depth. The original can accumulate illumination across passes and resolve it after painting foreground objects. Translucent layers can also differ due to premultiplication and rounding. For body-reactive templates the **Body reaction** switch controls the character pass and **Follow pose** controls the matching spell passes. Their parameters and pose data are snapshots. Editing one does not rewrite the others. Some spells use the stock silhouette as a mask or draw a silhouette as part of the effect itself. Removing the character layer leaves those authored effects intact. Shadow, dust and ghosts stay with the character. Straw stays with its dummy.

## Low-memory devices

The device profiles allow 32, 56 or 64 nodes per graph. Templates check each pass independently. On the 32-node profile, Potion's front and rear both fit, even though the combined example needs 33 nodes. Crystal Shard's rear remains editable and its larger front uses the original player. A template with any original passes still needs that player. Assets only offers standalone examples that fit the current budget. Preview images render when scrolled into view.

## Impact timing

In **Arrow Shot** and **Pistol Shots**, select a Hit Spark layer. **Open original** opens the parent move. **Cue source** opens the individual effect. **Open graph** edits only this impact. The graph uses the full parent canvas so the outer sparks and lights have room to travel. It preserves the parent Origin and child Cue attachment points.

The graph contains an editable project variable named `cueTicks`. Each entry is the child time at the corresponding parent frame in 1/120 second units. Repeated ticks hold the simulation during impact stops. Tick 60 is the end of the half-second effect. For example, the second pistol impact starts at ticks 0, 4, 4, 4 while the arrow impact starts at 3, 3, 3, 3. The layer stores the camera offsets separately. The bundled parent is consulted at conversion. Saved graph layers run without a cue callback or captured image frames.

The arrow and each bullet tracer use the same clock. Their `cueX` array stores the horizontal offset at each frame, including fractional travel. The Cue pivot follows that movement. The shaft and feathers share a pixel anchor while lamps retain their own fractional offsets. A new guided path defaults to Face travel for the arrow and Bend trail for a tracer. Explicit Fixed choices are retained.

**Pistol Shots** contains a muzzle flash, tracer and impact for each shot. Select **4 · Pistol shot** to adjust the second flash. The three flashes start three, two and zero simulation ticks after ignition. Each includes its own seed, smoke and casing. Devices limited to 32 nodes retain the reference flash while still editing the six tracers and impacts.

**Rocket Launcher** lasts 221 frames. Its Shotgun blast occupies only frames 34 through 138, including the recoil freeze. The graph starts on parent frame 34 and retains all 105 frames of the active window. If a source starts later, its offset is measured from frame 34. Repeating or unsupported windows continue to use the original player.

Run `node android/tests/fx-cues.cjs` with `@napi-rs/canvas`. It checks the complete moves at normal, mirrored and rotated settings, then isolates the flashes, impacts and projectiles on transparency with the Cue pivot, seeks out of order and compares GIF and sheet exports. The Rocket Launcher export fixture tests the isolated muzzle cue across all 221 frames in one GIF and six separate sheet pages under the device pixel limit. The app still enforces its single-sheet size limit. The actor, targets and unsupported effects in the full moves still use the reference player.
