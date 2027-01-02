# Rain Splash migration draft

[Rain-Splash.pcm.json](Rain-Splash.pcm.json) is a 50-node editable project based on commit `60112eb9`. The graph uses the particle formula limits and end-offset slots already available for Bubbles. It renders independently of the reference player and contains no baked frames.

The puddle, reflection, distant rim, crown walls, falling drops, impact flashes, near ripple crests, and fine rain are independently editable. This revision adds five ballistic beads per crown, velocity-dependent tails, bead landing flashes and rings, and the rebound jet with its pinched-off bead and light. The original palette is represented by graph colors. Edit `rainSeed` to reseed births and `puddleRadius` or `puddleSquash` to change the layout.

## Verification

Run from the repository root:

```sh
node android/tests/fx-draft.cjs water/rain-splash android/migration/Rain-Splash.pcm.json rainSeed 9 7 42
```

The serialized graph validated and rendered all 72 frames at 30 fps for each seed. No frame matched across all four passes. The table counts differing pixels summed over 72 frames before and after the bead and rebound additions.

| Seed | Base | Light | Alpha | Final |
| --- | ---: | ---: | ---: | ---: |
| 9 | 41,855 → 38,685 | 16,556 → 9,088 | 38,496 → 35,383 | 48,671 → 41,433 |
| 7 | 39,796 → 36,753 | 15,897 → 8,604 | 36,784 → 33,802 | 46,115 → 39,387 |
| 42 | 42,400 → 39,294 | 17,539 → 10,014 | 38,891 → 35,862 | 49,553 → 42,315 |

The first difference for seed 9 is on frame 0 in each pass. The table uses canvas pixel coordinates.

| Pass | Pixel | PixelFX RGBA | Draft RGBA |
| --- | --- | --- | --- |
| base | (65, 35) | 17, 43, 79, 185 | 13, 34, 68, 182 |
| light | (122, 35) | 13, 27, 34, 255 | 11, 23, 29, 255 |
| alpha | (65, 35) | 17, 43, 79, 185 | 13, 34, 68, 182 |
| final | (65, 35) | 17, 43, 79, 185 | 13, 34, 68, 182 |

## Remaining work

1. Sum the eight swells over signed water height and retain the difference between adjacent x samples for the lamp reflection. Preserve the source row and distance cutoffs and the byte truncation between water tint, sky tint, swell tint, and reflection.
2. Compare the beads, secondary rings, and rebound pass individually. The reference interleaves streak, impact, crown, spray, and rebound for each drop, while the draft batches these features. Check overlaps and verify their exact inks, integer endpoints, and light placement.
3. Verify alternate palettes, reverse seeks, transformed stages, exports, navigation, and low-memory cases before adding a verified recipe entry. Those checks were skipped for this draft.
