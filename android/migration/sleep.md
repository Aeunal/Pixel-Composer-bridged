# Sleep standalone graph draft

Built on `88d89ca9`. [sleep.pcm.json](sleep.pcm.json) exposes the stock head Y anchor, seed, editable lid pixels, dream motes and lights, and three age-sorted Z paths with shaded size steps, trails, and pops. Palette colors remain editable on the individual passes. The posed actor's detected eye positions and sampled skin colors require live actor inputs.

From the repository root:

```sh
node android/tests/fx-draft.cjs status/sleep android/migration/sleep.pcm.json sleepSeed 3 7 42
```

All 216 standalone frames matched across all four passes. There was no first mismatch or timeline warning. Alternate palettes, full reverse playback and live pose checks remain open.

After correcting screen-space dithering, the isolated layer passed 288 staged frames across default, mirrored, rotated and transparent playback, including fractional scale. All 32 shuffled seeks matched and both staged exports matched byte for byte. Run `node android/tests/fx-stages.cjs android/assets --draft status/sleep android/migration/sleep.pcm.json` to replay.
