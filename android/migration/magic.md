# Magic Missile

[Editable draft](Magic-Missile.pcm.json) with 56 nodes, 208 × 112 pixels, 57 frames at 30 fps. The worker built the charge, orbit, ribbon, motes, stars, spark streaks, burst, ring and lighting. The initial 54-node handoff matched only frame 0 at defaults.

Integration added a charge random-stream cursor. Each trial advances one draw plus four on a successful birth. The next rule uses that cursor for the angle, radius and color, then replaces it with physical velocity. Separate dim tails and bright tips replace a single-color line. Folding glow size into birth and removing the repeat node keeps this within the standard node limit.

Run from the repository root.

```sh
node android/tests/fx-draft.cjs projectiles/magic-missile android/migration/Magic-Missile.pcm.json magicSeed 6 19
```

Seed 6 matches frames 0–6. Frame 7 first differs in light at (22, 74), blue 89 instead of 88. Base diverges at frame 8. Seed 19 matches six frames total and first differs at frame 5 where a bright head covers a dim tail. Restore per-particle drawing order, then carry the conditional stream through flight and impact. Check the ribbon raster, burst timing, custom heights, reach and palettes before stage testing.
