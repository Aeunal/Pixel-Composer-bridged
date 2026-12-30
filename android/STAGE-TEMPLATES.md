# Layered PixelFX and pivot motion

## Three ways to use an effect

- **Assets → PixelFX templates** opens a separate slideshow with the selected performance. Try **Fireball throw**. The background, floor, dummy and character each have a track. Charge starts at frame 16, the projectile at 42 and both explosion passes at 55. These numbers use zero-based project frames at 30 fps.
- **Layers → PixelFX** adds just the effect at the playhead. The same rule applies to saved PixelFX rigs selected from **Graph**. Select a PixelFX track to add available scene parts separately. Each insertion takes one undo. Layers that extend beyond 3,600 frames or a total of 40 tracks are refused as a group.
- **Assets → PixelFX · 244 effects** retains the original combined player. Choose **Effect → Open as slideshow** for a separate editable copy. Keep the original if you need its exact lighting and body interactions.

A template exposes each authored rear and front pass and the explicit cues in all 12 chained moves. Effects with a single draw pass can have just one spell track. Drawing instructions inside that pass still run in the bundled module. The separate native graph reconstruction project is tracked in the [roadmap](PIXELFX-ROADMAP.md).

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
- **Arc height** raises the midpoint and **Side bend** shifts it horizontally. Gravity adds a midpoint lift of gravity × duration² / 8 with duration in seconds. The initial velocity compensates for gravity to keep the same impact point. Turning the projectile and adjusting the angle of its painted trail are manual. A world trail can trace the actual curved path. Use Still motion with zero offsets for exact endpoints.
- The dotted guide belongs to the editor. The project export uses the same placements without the guide. Depth keys are independent of motion.

## Verification and limits

Run `node --test android/tests/layers.test.cjs` from the repository root. The tests cover all 244 templates, scene-free inserts, all 12 cue lists, four destination frame rates, reverse seeks, mirrored limb masks, depth interpolation, named points, moving targets, cycles and reordering. The phone layout test also exercises the editor and undo. Neither test measures sustained phone frame rates.

For a visual baseline, install `@napi-rs/canvas@0.1.100` in a temporary Node environment. Run `node android/tests/template-compare.cjs android/assets template-errors.json` with that dependency on NODE_PATH. This compares each template to the combined rig at floor(0.35 × frame count) in native resolution with shake disabled. On 0.38.0, 65 of 244 samples matched byte for byte. Mean absolute RGBA error averaged across the 244 images was 0.104 on a 0–255 scale. The largest averages were Divine Shield (3.379), Black Hole (1.701) and Water Orb (1.029). The average includes empty pixels and is not a full-timeline fidelity score.

Independent layers composite light at their own depth. The original can accumulate illumination across passes and resolve it after painting foreground objects. Translucent layers can also differ due to premultiplication and rounding. For body-reactive templates the **Body reaction** switch controls the character pass and **Follow pose** controls the matching spell passes. Their parameters and pose data are snapshots. Editing one does not rewrite the others. Some spells use the stock silhouette as a mask or draw a silhouette as part of the effect itself. Removing the character layer leaves those authored effects intact. Shadow, dust and ghosts stay with the character. Straw stays with its dummy.
