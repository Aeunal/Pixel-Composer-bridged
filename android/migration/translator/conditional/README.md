# Conditional random streams

The offline compiler walks the Acorn AST for phases in `create().update(dt)`, counts direct RNG calls and the implicit draw in `Particles.spawn`, and derives burst loop offsets. It emits editable `rngTrials` expressions into the existing Magic Missile trials graph. The mobile engine evaluates the resulting fields without the source or Acorn.

The source yields 24 charge trials (four extra draws per success), 74 paired flight trials (five and seven extra draws), and three impact loops starting at cursor offsets 0, 156, and 228 after flight. Nested stochastic control flow is rejected. Draw counts for the known RNG methods reflect the vendored Mulberry32 API. Motion, draw-order, particle argument mapping and other raster fields remain the responsibility of the editable fixture. A source change that moves phases or adds particle parameters requires checking those fixture fields alongside the generated cursor.

From the repository root:

```sh
node --expose-internals --test android/migration/translator/conditional/translate.test.cjs
node --expose-internals android/migration/translator/conditional/generate.cjs > android/migration/translator/conditional/Magic-Missile-AST.pcm.json
node android/tests/fx-draft.cjs projectiles/magic-missile android/migration/translator/conditional/Magic-Missile-AST.pcm.json magicSeed 6 19
```

Rendering requires the native `rngTrials` operation included in Preview 0.69.0.

The emitted graph is byte-identical to the hand-authored conditional graph on the vendored source. Seed 6 matches 7/57 frames and seed 19 matches 6/57. The first differing passes and pixel coordinates are in [frames.jsonl](frames.jsonl). These are known visual mismatches from the editable draft, so the render comparison exits 1. The production recipe remains unregistered. Stage and mobile checks were skipped.
