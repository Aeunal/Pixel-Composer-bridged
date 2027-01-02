# Offline particle beat translation

Built on `f7f4dc88`. This experimental compiler lowers the Laser Bolt tail's original JavaScript AST into a six-node editable graph. The saved project contains one emitter, separate position and appearance rules, two paint nodes, and their blend. The emitter count, beam length, seed, physics formulas, and paint swatches are visible in the graph. Playback uses only the Android graph engine.

Run from the repository root with Node 24:

```sh
node --expose-internals android/migration/translator/particles/verify.cjs
```

Add `--write` to regenerate [laser-bolt-tail.pcm.json](laser-bolt-tail.pcm.json). The default run checks that the saved graph is current. No application files are written.

## Verified behavior

The test independently calls the bundled Laser Bolt source on the real PixelFX painter and captures only its tail calls before the first shade pass. It compares all 15 frames at lengths 20, 40, 56, and 80 for each of seeds 2, 7, and 42. A further 15 frames cover seed 93, length 53, and a five-color palette. All 195 frames match the base, additive light, and final RGBA byte for byte. The final RGBA comparison includes alpha. Six out-of-order reads for each setting match its saved forward render.

The test also changes the source velocity range to verify that source edits alter the emitted kinematics and checks that an unsupported paint operation is rejected.

## Scope

The compiler recognizes a fixed-phase `beat` schedule with a uniform lifetime bounded by one period, constant declarations, a terminal visibility rejection, a conditional glow, and a solid line with palette branches. The emitter is an indexed array, with phase, age and lifetime calculated in the rule so the graph can be sought directly. The RNG streams match PixelFX's separate scheduling and appearance streams. Separate ink and glow passes are valid for the tested tail because there is one line per live particle and the additive light plane has independent ordering.

This is a translated tail, not a whole Laser Bolt conversion. The body, spirals, glint and ambient lighting are covered separately by the production recipe. The compiler does not model stateful update loops, overlapping generations, random draws on conditional branches that affect later draws, arbitrary JavaScript, or mixed paint sequences. The tested path assumes ordinary finite inputs, supported graph coordinate ranges and the effect's local viewport. Transformed stage and export parity were not tested. Do not register this partial project as a complete recipe.
