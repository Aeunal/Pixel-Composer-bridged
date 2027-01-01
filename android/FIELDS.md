# Mathematical fields and reusable graphs

## Try the laser body

Open **Assets → Laser Bolt · Body study**. The 128 × 32 graph renders the shaded body alone. The separate sparkle, dashes, spiralling dots and additive light are excluded. Select **Edit field** and drag the frame slider. Tap a pixel in the preview to see distance, radius, band, pulse, alpha and palette index. Try the center at (100, 16) or a changing edge. Close to discard. Apply commits one undoable edit.

The study uses Size for length, Width in tenths of a pixel for the taper, Rate for travelling pulse cycles and Amount for width modulation in percent. Origin X/Y locate the field in pixels. The project attachment named Origin is independent. The edge uses a hash of local X and frame, so changing the noise seed has no effect on this particular recipe. Change any palette entry with the inspector. Integer and color controls support animation.

## Import the example graphs

Download a project and open it through **Assets → Open file**. Both are editable and contain no pre-rendered frames.

- [Ion-Body.pcm.json](examples/Ion-Body.pcm.json) changes the palette and the beam's width, length, pulse rate and modulation. It uses the same field as the reference study.
- [Twin-Moons.pcm.json](examples/Twin-Moons.pcm.json) feeds animated island and cloud maps into copies of the same curved surface filter. Open **Graph → Master** to inspect the two input cables. In **Animated maps**, raise Size on Islands to enlarge the features. Change one moon's palette to confirm that the copies can be edited independently. To swap textures, reconnect the source in Master.

## Write a field

Choose **Generate → Math field** for a source or **Color → Field filter** to use an upstream image. One numerical assignment per line defines a directed graph. Earlier values can feed later expressions. A named group takes one to eight scalar inputs and returns a number. The same group can be used repeatedly.

```
ring(a,b) = hypot(a,b)
left = ring(x+12,y)
right = ring(x-12,y)
nearest = min(left,right)
index = 3.5 + 3.5*cos(nearest/3 - phase*tau*rate)
alpha = nearest < size
```

Set Origin X/Y to the desired center. Outputs are **index** (required, clamped to 0–7 with linear interpolation between colors) and **alpha** (optional, 0–1 with default 1). Keep a formula across projects with **Save formula on device**. Select it and tap **Load** in another field of the same type. The last 16 named recipes per type are local. Each editable project embeds its own formula, controls and keys.

| Names | Meaning |
| --- | --- |
| x, y | Local pixel centers relative to Origin X/Y |
| stepTime | Elapsed seconds by accumulating 1/fps each tick. Useful at rounding boundaries in fixed-step simulations |
| screenX | X pixel center after a layer mirror, before placement and scale. Use for screen-anchored dither |
| log, asin, sign | Natural logarithm, inverse sine in radians, and sign |
| smooth(low,high,value) | Clamped Hermite interpolation |
| hash3(a,b,c), bayer(x,y) | Three-integer deterministic hash and 4 × 4 ordered dither threshold |
| coatIndex, coatAlpha | Optional pair. Place a translucent palette color under the main color, truncating palette indices and byte channels between writes |
| emitIndex, emitPower | Optional pair. Add light from a palette entry on a separate surface, even over transparent pixels |
| px, py, u, v | Absolute pixel centers and normalized coordinates |
| w, h, frame, frames, fps | Project dimensions and timeline, zero-based frame |
| time, phase, pi, tau | Seconds, frame divided by frame count, π and 2π |
| size, width, rate, amount, seed | Integer controls. Only inputs used in the field change the output |
| red, green, blue, opacity | Current source pixel, normalized. Zero without a surface |
| sample(px, py, channel) | Nearest cell by floored coordinates. Channels 0–3 are RGBA. Returns zero outside the image |
| noise(x,y), rand(a,b) | Smooth seeded value noise and deterministic two-integer hash |
| abs, floor, ceil, round, sqrt, fract, sin, cos | Unary math, angles in radians |
| min, max, pow, hypot, atan2 | Two inputs, atan2 takes Y then X |
| if(test, yes, no), mix(a,b,t), clamp(v,min,max) | Select, interpolate or constrain numerical values |

Use +, -, *, /, %, parentheses, comparisons, && and ||. Comparisons yield 0 or 1. Inputs are numerical, branches are evaluated eagerly and non-finite results become zero. Division or remainder by zero gives zero. Names are case-sensitive. There are no scripts, loops, mutable variables, recursive calls or arbitrary property access.

## Reuse RGBA groups

In Graph select native nodes and split them into a subproject. **Master → Reuse subgraph** creates an independent editable copy with a new name. Choose an RGBA source for each incoming cable. Internal connections, keyframes and exposed outputs are remapped. Reconnect outputs from Master or edit the copy in Graph. Copies leave the current output alone. Keep embedded images and desktop-specific renderer state outside the group and feed their output into its ports. Cyclic dependencies are rejected.

## Chat and limits

Use guide with a node ID to read the formula, inputs, functions and presets. In edit_project or validate_edit, use `{"op":"field","id":1,"formula":"index = 7*u"}` or supply preset instead of formula. probe_field takes node_id, frame, x and y, returning computed values for a single pixel. Use group with inputs containing member IDs and a label. Read subgraphs in read_project to find the group number and port order. Use instance with that number as id and an inputs array of source IDs. The receipt includes new member and output IDs.

Each field allows 4096 characters, 48 lines, 192 expanded operations and four nested group calls. Total work per graph is bounded by device tier and pixel count. Playback preserves the source coordinate grid. Complex or high-resolution fields may play below the requested frame rate. Execution is currently on the CPU. Use smaller canvases or simpler formulas when a budget check fails. Existing graph node, surface memory and undo limits also apply.

## Facets and distance fields

**3D & light → Facet map** casts parallel rays through a convex cut. The red byte stores the brightness step multiplied by 32. Green is a nonzero face ID, blue marks lower faces and alpha is coverage. In a Field filter, use `round(red*255/32)` for the step. Compare the green channel with its right and lower neighbors for ridges. [Gem Spin](examples/Gem-Spin.pcm.json) keeps palette selection and outline in separate nodes. Change Sides, Crown or Tilt on the map to alter geometry.

`heartSdf(x,y)` estimates the signed distance to a normalized sextic heart, with positive Y upward and negative values inside. The [Heart Pickup](examples/Heart-Pickup.pcm.json) body uses half-pixel differences to light its bevel.

## Pixel stamp

Use **Generate → Pixel stamp** for small indexed drawings. In **Edit pixel stamp**, tap a color or the eraser, then draw in a pose. Duplicate a pose before changing its silhouette. **Apply stamp** records one undo step. **Cancel** discards changes. The node's eight color inputs affect all poses. Choose Fixed, Cycle with a frame hold, or Seeded.

In a saved node, each row contains palette indices 0 through 7 and dots for transparent cells. Blank lines separate up to 32 poses. Each pose has equal-width rows, at most 64 × 64 pixels. Total text is limited to 16,384 characters.

## Cutting planes and projected paths

[Crystal Shard](examples/Crystal-Shard.pcm.json) demonstrates both nodes. Select **Body, cap and chipped faces → Edit cutting planes**. Set a plane's direction, offset and finish. Duplicate a plane and move it inward to chip another corner. Each half space keeps points whose dot product with the plane normal is at most its offset. Like Facet map, Convex cuts outputs lighting in red, face ID in green and a lower-face flag in blue. A Field filter applies the palette.

**Light climbing fractures → Edit path segments** edits 3D endpoints in object coordinates, with positive Y pointing up. Match the turn, roll, tilt and bob of the solid to keep the lines attached. The connected surface clips the projected marks. Exclude color also skips the specified RGB. The original surface is a separate branch that can be shaded independently. Apply geometry makes one undoable change. A node accepts up to 48 planes or 96 line segments.

## Local math fields

Set Half width and Half height to evaluate a rectangle around the field origin. Zero keeps the full canvas dimension. Pixels outside the rectangle stay transparent. Animated extents reserve the full dimension during validation. Rocket uses a 44 by 9 pixel half extent to keep exhaust calculations local.
