# Recording paths and following characters

Preview 0.36.0 adds a **Path** tab to slideshow and PixelFX rig layers. Existing files keep their previous positions and particle behavior. Paths and trail settings belong to the stage clip. Changing a take leaves the original graph in Assets intact.

## Draw with a finger or pen

1. Use **Assets → Open file** with [Comet Pen](examples/Comet-Pen.pcm.json). It contains a 12-node graph and a synthetic figure-eight stroke with varying pressure. Press **Path → Replay** to see it. Choose **Guide** to hide or show the path and pivot.
2. Tap **Redraw** and draw on the preview. On a fresh layer this button says **Record path**. Move the pen or finger while touching the screen. Lift to commit the take. **Undo** restores the previous stroke and offsets. A cancelled pointer or a switch to the background during capture drops the unfinished take.
3. For a close edit choose **2×** or **4×** first. Drag to pan while the pen is disarmed, then record. **Fit** returns to the full stage. The canvas zoom, guide and current frame readout are preview controls and do not appear in the exported frames.
4. Change **Path timing** or **Smoothing**. Scrub to compare motion, speed in pixels per second, heading in degrees and pressure at that frame. A heading of 0° points right and 90° points down. The display derives speed and heading from the current path segment.
5. Export **Save editable project (.pcm.json)** to retain the take. Animated GIF and sprite sheet export replay from frame zero using the same compositor as the editor.

Recording starts at the clip's first frame. It replaces the layer's X and Y offsets with zero. Afterwards **Transform** can offset the entire stroke. A hidden layer, a clip outside the stage timeline or a layer already following another layer cannot start a stroke. Detach it in **Transform** or record on the parent. The current pivot is the point under the finger. Choose **Origin** or a custom point before drawing if the center is unsuitable.

| Playback | Timing |
| --- | --- |
| Recorded | Use the original milliseconds and hold at the end. The clip can trim a long stroke. |
| Fit clip | Preserve relative timing and pauses, stretching the full take between the first and last clip frames. Selected automatically for an overlong take. |
| Even speed | Cover equal distances in equal time over the clip. Pauses disappear. |

Smoothing uses a weighted neighborhood of up to eight samples on each side. The two endpoints and the original recording are preserved. A pen that reports pressure can vary trail width and light. Mouse and finger strokes use full pressure. Pen hover alone does not record.

## Three ways to move an effect

Use the same take and seed for each comparison. In Comet Pen choose **Graph inputs** to adjust the spark count, drift and seed.

- Turn **World particles** and **World trail** off. All sparks move with the graph. This works for a projectile with a rigid local tail.
- Enable **World particles**. Beat, Cycle, Stream and Burst emissions use the emitter's position at birth. Subsequent flight and shading still come from the editable nodes. Array particles remain attached, which keeps the nib on the path. This option is available on graphs containing particle emitters.
- Add **World trail** for a separate stroke in stage pixels. Choose the pivot, a graph point or a character joint. Try small spacing with Disc stamps for a continuous line or wide spacing with Cross stamps and scatter for sparks. Set lifetime, radius, pressure response, light and two colors. The trail can be used alone on a PixelFX performance, graph or caption.

**World particles** compensates for changes in the layer's placement. The local graph still defines flight, clipping and compositing. Use a sufficiently large transparent canvas for long particle flights. A moving X or Y parameter *inside* an emitter is evaluated at the sampled frame. To retain position history, move the layer along a path or attach it to a rig. **World trail** is drawn directly on the stage and can extend outside the layer. It is drawn behind the clip except on PixelFX layers with a baked background, where it overlays the image. Both effects end when the clip or its parent becomes inactive.

## Follow an attack

Open [Hand Trail](examples/Hand-Trail.pcm.json). The first layer uses the bundled Lightning call performance. **Path → Trail point → Near hand** samples the pose, including shake, mirroring and the action's timing. The second layer is Storm Hand. Its origin follows that hand through **Transform → Follow layer / Follow point**. Switch **World particles** off and back on for the graph layer, then compare the sparks around frames 23–38. The graph and the character are separately editable.

## Storage and verification

The optional clip field `path.samples` stores ordered tuples of elapsed milliseconds, stage X, stage Y and pressure from 0 to 1. The first timestamp is zero. Equal timestamps replace the prior sample. Long recordings are thinned at 4,096 samples. Guide positions, derived speeds, historical poses and cached render buffers stay out of the saved file. Trail sampling preserves intermediate corners on independent strokes and uses stage ticks for character joints. Each trail has a budget of 1,024 stamps and up to 1,500 ms of history.

Run `node --test android/tests/paths.test.cjs` from the repository root. Tests cover time and distance interpolation, capture bounds, pressure, coordinate transforms, historical birth positions, subframe corners, joint tracking and invalid imports. [Phone tests](tests/stage-ui.cjs) exercise recording while zoomed, cancellation, undo, redo, playback controls, hiding the guide, reload and editable export. The pen values in automated checks are simulated. Verify the pressure curve and latency on the target hardware before tuning defaults.

The release check varies both example projects with mirroring on and off, rotations of −65° and 120°, scale at 75% and 124%, and transparent and opaque backgrounds. It compares frames 0, 7, 16, 27, 33, 48 and 72 with a fresh compositor reading the serialized stage in a different order. All 224 checks matched. This checks repeatability under transforms. It does not establish reference fidelity for other effects.

GIF stores time in hundredths of a second. The encoder rounds each cumulative timestamp, then writes its difference from the previous timestamp. For example, 90 frames at 30 fps now total 300 centiseconds. Some GIF viewers impose their own minimum frame delay, particularly above 50 fps.
