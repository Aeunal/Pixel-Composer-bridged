# Slideshows and PixelFX projects

Open Assets by tapping the project title. Use **Master slideshow** to build a timeline or **Examples → PixelFX** to explore an effect. Both open a dedicated editor. The folder button returns to Assets. Each project has its own autosave and undo history. Edits in a stage never write back to the original node graph.

## Build a slideshow

1. Under **Project**, choose a name, pixel dimensions, frame count and playback rate. The default is 320 × 180 at 24 fps. A new show starts with five seconds of space. Shorten Total frames to trim unused time.
2. Choose **Layers → Graph**. Embed a saved graph, a built-in example or a saved PixelFX rig. Use **At playhead** to overlap clips or **After last clip** for a sequence. Imported rig layers start with a transparent backdrop. The **Effect** tab can restore a backdrop.
3. A clip's colored bar shows its active interval. The numbers on each row start at zero and include both ends. Select a row to move to its start. Higher rows cover lower rows. Raise, lower, hide or copy a layer to adjust the stack.
4. **Timing** sets the start, duration, source offset in source frames, speed and repeat. A clip without repeat holds its final source frame until the clip ends. The loop icon controls playback of the master timeline and GIF. It is independent of source repeat.
5. Drag the preview to position the selected layer. **Transform** adds numeric offsets in pixels, scale, rotation in degrees, opacity and blend mode. Layer and project shaders include Vignette, Scanlines and RGB split.
6. For a transition such as Iris, choose **Layers → PixelFX**, then filter by Transitions. Place the wipe across the cut, scaling it to cover the canvas. For 320 × 180 transition effects on a 256 × 144 stage use 80% scale. Move the cut under the closed part of the wipe.
7. Undo and redo affect the active editor. Leaving the editor releases the session history. To keep a version, duplicate it in Assets or export a project file.

## Captions

**Layers → Caption** adds timed text. Edit the font family, size, weight, text color, background opacity and color, and outline color and thickness. Use Timing for a typewriter reveal, fade, slide, rise, pop, drift or zoom. Ease frames controls the entrance or fade interval. Drag to position the caption, or rotate it under Transform.

Use **CC** to preview without captions. Visible cues are rendered into GIFs, sprite sheets and stills. For switchable subtitles, turn CC off, export the clean animation and save **WebVTT captions** separately. The WebVTT file contains cue text and timing. Styling, position, motion and rotation stay in the editable project. Hidden caption layers are excluded from both paths.

## PixelFX studio

The offline gallery provides 244 effects across 21 categories. Search by name or keyword, or choose **With rig** for the 73 effects with a performed action. Gallery thumbnails are stills rendered on demand. Opening an effect starts animation playback in a new project.

- **Effect** controls mirroring, light, backdrop and the options exposed by that effect. Depending on the effect these include seed, text, numeric settings, color ramps and palette presets. The available options differ by effect.
- **Rig** appears for performed effects. Show the player, a target where supplied, camera shake or a skeleton guide. Choose a pose and tap **Go to pose**. Adjust lean, crouch, facing angle or hand and foot coordinates. An asterisk identifies a modified pose. The skeleton overlay is excluded from exports.
- Set backdrop to **none** and enable project transparency for a transparent PNG or sprite sheet. GIF has binary transparency and limited colors. If motion reaches beyond the original effect bounds, reduce scale or move the layer.
- **Change effect** replaces the current rig setup. Undo returns to the previous setup.

## Portability and limits

Use the download icon for an editable `.pcm.json`, animated GIF, PNG, sprite sheet or WebVTT. Open editable files in **Assets → Open file** on Preview 0.31.0 or later. The stage format is `pcm-stage-1`. Graph clips embed snapshots so updating the original graph requires adding it again. PixelFX clips store an effect ID and settings. The app only executes its bundled modules.

The editor supports up to 40 layers, 3,600 frames and 60 fps. Canvas size, GIF and sheet pixel budgets depend on the device. Editable files are limited to 36 MB. Graph snapshots can use substantial space when they contain images. Large overlapping layers may play below the selected frame rate. Export evaluates every output frame. System fonts may vary across devices.

Stage projects have dedicated controls. The chat tools and desktop PXC workflow currently operate on node graphs. PixelFX settings are exposed through the studio and slideshow layers. There is no conversion to an editable chain of Pixel Composer nodes, arbitrary rig import, audio track or MP4 encoder in this version.

## Source and verification

[Patch PixelFX](https://github.com/patch-gg/pixelfx/tree/5294518ce7c72e48b6100a744596e0acf57f2826) supplies the original effect, drawing and rig code. The APK includes the unmodified source modules, [MIT license](assets/pixelfx/LICENSE) and [notices](assets/pixelfx/NOTICE.md). The separate gallery font and gallery UI are excluded.

`tests/stage.test.cjs` compares each effect with a direct upstream draw at 35% of its timeline and tests graph retiming, cues, pose changes, invalid settings and scrubbing. `tests/stage-ui.cjs` runs within the gallery phone test. It exercises the gallery, a pose edit, undo and redo, graph sequencing, caption visibility, persistence, GIF and subtitle downloads and an editable project round trip.

## Pivots and attachments

- In a graph use **Project settings → Attachment points**. Coordinates are whole pixels from the top left, right and down positive. Choose **Origin** for the primary point or add a name like Muzzle. Up to 32 points can sit inside or outside the canvas. A graph embedded in a slideshow is a snapshot. Reinsert it to pick up later graph edits.
- Select a clip in **Layers**, then open **Transform → Pivot**. Center preserves the existing placement. Origin on a PixelFX clip uses its authored location, for example (108, 16) on Laser Bolt. Graphs offer their saved points. Custom uses source X and Y in pixels. **Show pivot** marks the pivot in the editor only. Mirror reflects the source and its points. Switching the pivot on a free layer compensates the offsets to keep the image in place within the offset range.
- Try **Layers → PixelFX → Fireball throw**, then add **Laser bolt** at the same frame. On the bolt choose **Transform → Pivot → Origin**, set **Follow layer** to the actor and **Follow point** to Near hand. Adjust Rotation and offset. Extend the bolt duration and enable Repeat source if the action lasts longer. Play or scrub to check the attachment. The bolt stays attached until its clip ends or you detach it. To simulate release, sequence an independent second clip.
- Links follow position, including parent rotation, scale, pose, mirroring and camera shake. Child rotation and scale are independent. Offsets and dragging use stage pixels. An inactive or hidden parent suppresses its followers. Reordering keeps links intact, deleting a parent detaches its direct followers, and undo restores the links. Cycles are rejected. Attachments do not yet record motion history.
