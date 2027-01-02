# Magic Missile

[Editable draft](Magic-Missile.pcm.json) with 56 nodes, 208 × 112 pixels, 57 frames at 30 fps. The worker built the charge, orbit, ribbon, motes, stars, spark streaks, burst, ring and lighting. The initial 54-node handoff matched only frame 0 at defaults.

Integration added a charge random-stream cursor. Each trial advances one draw plus four on a successful birth. The next rule uses that cursor for the angle, radius and color, then replaces it with physical velocity. Separate dim tails and bright tips replace a single-color line. Folding glow size into birth and removing the repeat node keeps this within the standard node limit.

Run from the repository root.

```sh
node android/tests/fx-draft.cjs projectiles/magic-missile android/migration/Magic-Missile.pcm.json magicSeed 6 19
```

Seed 6 matches frames 0–6. Frame 7 first differs in light at (22, 74), blue 89 instead of 88. Base diverges at frame 8. Seed 19 matches six frames total and first differs at frame 5 where a bright head covers a dim tail. Restore per-particle drawing order, then carry the conditional stream through flight and impact. Check the ribbon raster, burst timing, custom heights, reach and palettes before stage testing.

## Batch 3 draft, based on 60112eb9

The draft continues the same conditional Mulberry32 cursor through all 74 flight substeps. Each substep tries a mote first (60% with five additional draws), then a star (25% with seven additional draws). Impact motes, stars and sparks use their positions in the resulting shared stream. The graph stays at 56 nodes. It requires the experimental [field patch](magic-rng-fields.patch), which adds the bounded generic `rngTrials` function. The function clamps the rewind to 128 rounds and supports an optional second trial per round.

Keep the original project above for stock builds. The [conditional stream variant](Magic-Missile-Trials.pcm.json) needs an experimental field operation. From a clean checkout run the following commands. The comparison exits 1 for known differences. Remove the patch after testing.

```sh
git apply android/migration/magic-rng-fields.patch
node --test android/migration/magic-rng.test.cjs
node android/tests/fx-draft.cjs projectiles/magic-missile android/migration/Magic-Missile-Trials.pcm.json magicSeed 6 19
git apply -R android/migration/magic-rng-fields.patch
```

Batch 3 compared every frame in all four planes. The experimental [cursor test](magic-rng.test.cjs) independently checked 450 offsets against the original generator.

| Seed | Exact frames | First base | First light | Base changed pixels, before → after | Light changed pixels, before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6 | 7/57 | 8 | 7 | 8056 → 6158 | 51522 → 48713 |
| 19 | 6/57 | 5 | 7 | 7991 → 6484 | 46529 → 45787 |
