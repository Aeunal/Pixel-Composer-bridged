# Damage Number draft

Base commit `88d89ca9`. The editable digit stamp drives scaling, bevels, outline, shadow and dither. A piecewise formula reconstructs the bounce and squash. Seeded emitters generate the burst rays, spark trajectories and landing stars. Glints, ring and additive light are independent passes.

```sh
node android/tests/fx-draft.cjs ui/damage-number android/migration/damage-number.pcm.json damageSeed 2 7 42
```

The 32 frames match on all four passes for each seed with no timeline warnings. No first mismatch. The prototype uses the default `-27` glyph layout and palette. Text and palette import and device tests remain open.

After correcting screen-space dithering, the isolated layer passed 128 staged frames across default, mirrored, rotated and transparent playback, including fractional scale. All 32 shuffled seeks matched and both staged exports matched byte for byte. Run `node android/tests/fx-stages.cjs android/assets --draft ui/damage-number android/migration/damage-number.pcm.json` to replay.
