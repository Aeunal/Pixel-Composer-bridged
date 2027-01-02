# Hit Flash native graph prototype

`Hit-Flash-mask.pcm.json` is an editable 80 × 64, 15-frame graph. `hit-flash.cjs` builds it from the stock actor supplied by the test harness. The graph stores indexed actor stamps and formula nodes, with no cached reference frames or reference runtime dependency. The actor surface feeds separate luma recolor/recovery and four-neighbor outline passes. The graph also draws the impact rays, seeded comic wedges, and additive lights. The seed, line count, and strike side are editable graph variables.

The Field Filter emits outRed, outGreen and outBlue directly when index is omitted. This preserves both color truncations without changing existing palette scripts.

Run `node android/migration/hit-flash.cjs`. All 15 default frames matched on base, light, alpha and final in FxReview.open. Direct byte checks also passed all 15 frames on base, light and final with seed 0, three lines, left strike and a three-swatch palette, and with seed 91 and 13 lines.

The prototype has no FxReview registration or stage integration. The stock actor stamps are replaceable surfaces. The stage path still needs to feed the live posed actor pixels and transformed chest anchor, and to preserve on-body effect behavior, timing, and camera shake. Palette edits should regenerate the three color literals alongside the graph swatches. The current parametric wedge raster has an execution budget, so the supported line count needs a stage-range test or a polygon raster implementation before production registration. Transformed compositor rendering and exports have not been tested.
