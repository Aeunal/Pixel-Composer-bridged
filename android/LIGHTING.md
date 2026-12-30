# Additive light in Preview 0.34.0

## Try it

Open **Assets → Laser Bolt · Light study**. Select the output and tap **Inspect light**. Drag the frame slider to compare the rendered image, the base color and the emitted RGB on black. Tap the same location in any preview to see its three numerical readings. A white pixel can have different light values while its final color remains white.

The [Laser Light project](examples/Laser-Light.pcm.json) contains two editable math fields, four lights, five blends and a light pass. The cross is a separate field. Its arm length and the pink halo radius use matching expressions for the 15-frame timeline. To extend the beam, increase the body Size and move the segment endpoint left by the corresponding distance. The endpoint is independently editable.

For a different example, open [Orbital Lights](examples/Orbital-Lights.pcm.json) through **Assets → Open file**. The project combines a star field with two rings, moving points and short horizontal streaks. The source expressions use a 48-frame period. Change Light gain on the final node, or change the color and reach of a single source.

## Make a light

1. Add **Radial light**, **Segment light** or **Ring light** from **3D & light**. Connect the light to the foreground of a **Blend** node and your artwork to its background. Normal blend works. Additional blends accumulate the RGB light. Foreground opacity scales its contribution.
2. Choose **Canvas center** for offsets from the center pixel or **Top left** for absolute coordinates. Both endpoints share the same origin. **Corner** uses integer grid lines. **Pixel center** adds half a pixel on both axes. **Row center** adds it to Y only. **Column center** adds it to X only.
3. Set the falloff distance in pixels. Brightness falls quadratically to zero. A segment has round end caps. Ring radius controls the center line of the luminous band.
4. Set peak intensity, then pulse depth and cycles. At 50% depth the dimmest value is half the peak. Cycles are per timeline. Phase is in degrees. A phase of 90 starts at the peak. All numerical and color parameters accept animation.
5. Use **Light pass** to adjust the accumulated light without altering base color. **Composite** retains both planes. **Base** removes the light, **Light** displays its RGB on opaque black and **Flatten** bakes a single RGBA image.

## How composition works

Each light contributes to an 8-bit RGB plane. A sample at or below 0.004 contributes nothing. Each source truncates fractional channel values and addition saturates at 255. Later gain adjustments cannot recover energy that has already clipped.

Blend combines base colors using its ordinary mode. Light adds independently, including over opaque paint. Use Mask to block the light or Flatten to make later paint cover it. Transform, tile, mirror, offset, sheet, mosaic, wave and the source of Mask preserve separation. Mask scales emission by its matte. Ordinary color filters, imported desktop operators and temporal effects receive the resolved image. Place light after those effects to keep it independent. The engine accounts for the extra surfaces in the device budget and uses CPU processing for lit branches.

An unshaded graph clip places both planes with the same slideshow pivot, rotation, mirroring and scale. It adds light after placing the clip's base. Later clips can cover it. A clip shader runs on the combined appearance. Existing PixelFX reference clips keep their original renderer.

When rendering onto transparency, alpha becomes the larger of the base alpha and the brightest emitted channel. The renderer adds light to premultiplied color before converting back to straight RGBA. PNG and GIF cannot store independent light. To preserve additive blending in another editor, export the Base and Light views separately and add the light image over the base. To keep the node data, save the editable project. Canvas round trips may quantize translucent colors.

## Chat and verification

Ask the assistant to change a light and call `probe_light` at the same point before and after the edit. Supply zero-based frame, x, y and optionally node_id. The tool returns base RGBA, light RGB, final RGBA and whether a separate plane exists. It inspects the draft locally.

Run `node --test android/tests/lighting.test.cjs` from the repository root. The comparison selects the original body shade, sparkle pixels, sparkle halo, two other radial lights and segment light. It skips travel dashes, their moving lights and the spiral dots. A separate test replays all source emission calls including the moving tail at their original subpixel coordinates. This tests the lighting math. Particle generation and the complete animation comparison remain separate milestones.

### Release checks

Build 79 ran the light study in 4.821 ms median and 24.51 ms p95 on the CI CPU. These are host measurements. The Android emulator verifies installation and the editing workflow separately. A physical phone and live model were unavailable.

The signed renderer reproduced all 48 distinct Orbital Lights frames and the Laser Light comparison. The slideshow check covered 64 opaque placements with 90-degree rotations, both mirror states, two scales and four frames. All matched exactly. In a separate 15-frame transparent Canvas round trip using the desktop test harness, 463 channel readings differed by at most 0.612 on a 0–255 premultiplied scale. The graph's own transparent RGBA comparison is exact before Canvas conversion.
