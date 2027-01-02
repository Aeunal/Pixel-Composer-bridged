# Blinds · Tilting slats

[Editable draft](blinds.pcm.json) from base 88d89ca9. The 26-node graph is 320 × 180 at 30 fps. The graph separates tilting slat faces, lit edges, gap illumination, spinning glints, and seeded dust.

```sh
node android/tests/fx-draft.cjs transitions/blinds android/migration/blinds.pcm.json seed 1 7
```

The table reports each pass’s first difference and its total differing pixels across the full timeline.

| Seed | Exact frames | Base | Light | Alpha | Final |
| --- | ---: | --- | --- | --- | --- |
| 1 | 23/60 | F6 at (48, 45), 630 pixels | F4 at (0, 24), 129431 pixels | F4 at (0, 24), 108008 pixels | F4 at (0, 24), 122383 pixels |
| 7 | 24/60 | F6 at (114, 44), 580 pixels | F4 at (0, 24), 129342 pixels | F4 at (0, 24), 107946 pixels | F4 at (0, 24), 122321 pixels |

The sampled slat edges and gap boundaries still differ on overlapping rows. Dust uses independent trial draws and simplified drift instead of the source conditional stream and exact cross twinkle. The draft remains outside the production registry. Stage transforms, export, and mobile tests were skipped.
