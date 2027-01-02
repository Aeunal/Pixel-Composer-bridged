# PixelFX primitive translator

Base commit `f7f4dc88`. The offline translator parses the vendored PixelFX source and emits a native, editable Math Field for a selected `p.px`, `p.dot`, `p.rect`, `p.line`, `p.circle`, `p.ellipse`, or `p.ring` call. It keeps coordinates, supported guards, palette indices, and supported color and opacity callbacks as formulas. Lines reconstruct the painter's integer raster from snapped endpoints. Rectangles round both ends. Curved shapes evaluate the same pixel-center tests and apply the source's ordered-dither threshold.

## Reproduce

Run from the repository root with Node 24 and Acorn 8 or Node's bundled Acorn.

```sh
node --expose-internals android/migration/translator/primitives/check.cjs
```

Add `--write` to regenerate the five example fields. The test independently taps the selected source Painter call, draws only that call into an empty frame, and compares the complete base RGBA buffer. It runs every frame with each of two palettes. The tests also cover 49 endpoint pairs with sloped, axis-aligned and coincident lines, fractional endpoint snapping, and color and opacity callbacks.

| Original | Isolated graph | Exact frame comparisons | Source call count |
| --- | --- | ---: | ---: |
| Spark Arc | Stand base | 120 | 120 |
| Spark Arc | Stand highlight | 120 | 120 |
| Shadow Flames | Scorched floor | 144 | 144 |
| Damage Number | Burst heart | 64 | 4 |
| Damage Number | Expanding ring | 64 | 14 |

No first mismatch was observed. Frames without a selected call verify that the translated guard leaves the graph transparent. The examples carry no emitted light and do not reproduce the rest of their source effects.

## Coverage limits

Selection is explicit by source line and enclosing draw entry. An ambiguous line or a selected call under a loop or short-circuit expression is rejected. The compiler accepts a reviewed subset of scalar expressions and follows preceding constants. It does not implement arbitrary JavaScript scope, mutation, side effects, helper calls, early-exit control flow, or arbitrary callback code. Feed constant palettes or reviewed ramp bindings. Clock choice requires review for simulated effects. The isolated checks cover the original-sized canvas and no stage transform or export. Registration and whole-effect parity are outside this handoff.
