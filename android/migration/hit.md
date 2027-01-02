# Hit Flash native graph prototype

`Hit-Flash-mask.pcm.json` is an editable 80 × 64, 15-frame graph. `hit-flash.cjs` builds it from the stock actor supplied by the test harness. The graph stores indexed actor stamps and formula nodes, with no cached reference frames or reference runtime dependency. The actor surface feeds separate luma recolor/recovery and four-neighbor outline passes. The graph also draws the impact rays, seeded comic wedges, and additive lights. The seed, line count, and strike side are editable graph variables.

The Field Filter emits outRed, outGreen and outBlue directly when index is omitted. This preserves both color truncations without changing existing palette scripts.

## Reproduce and verify

Run `node android/migration/hit-flash.cjs` from the repository root.

All 15 default frames match on base, light, alpha and final through `FxReview.open`. The standalone range sweep matches 360 forward frames and 360 shuffled seeks against saved upstream images on the same passes. It covers every stage line count from 3 to 13 with both stage sides (1 and 2), seed endpoints 0 and 99999, varied middle seeds, the original palette and a three-swatch override. It also checks side -1 directly with the original effect factory. The runtime guide derives the bounds from `Stage.numbers`. No differences were found in these cases. Before the fix, the range sweep first failed on the base pass of frame 0 with side 2, seed 99999, three lines and the custom palette. The former positive size encoding rounded side 2 to a different position. The five-pixel center now uses the field's signed rate parameter so its origin agrees with the ray and light nodes.

## Integration gaps

The prototype stays outside FxReview registration and stage integration. The stock actor stamps are replaceable surfaces. The stage path still needs the live posed actor pixels and transformed chest anchor, with on-body timing and camera shake. Palette edits should regenerate the three recovery color literals alongside the graph swatches. The wedge raster passed the full stage line-count range in the isolated renderer. Out-of-range line counts are outside the sweep. Transformed stage rendering, exports, navigation and phone checks remain open.

Standalone exports passed for the default stock actor with seed 17. Run `node android/tests/fx-draft.cjs --audit impacts/hit-flash android/migration/Hit-Flash-mask.pcm.json hitSeed 17` to reproduce 15 matching frames, eight deterministic seeks and byte-identical GIF and sheet.
