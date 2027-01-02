# Offline PixelFX shade translation

This prototype parses JavaScript with Acorn 8 and emits editable Math Field assignments. It reads the original callback, not the hand-authored formula. No JavaScript or reference runtime is embedded in the field. The source effects and the generated examples retain the bundled PixelFX license and source notices, including Sprite Fusion credits in the original files.

The harness supplies a target node, parameter bindings, palette layout, geometry, timing and all other graph layers from an existing recipe. Bullet Tracer uses stops 1–8 of its nine-color palette. This is a layer compiler. Running it on a completed recipe does not discover wiring, emit particle simulations or prove a new effect has migrated. Keep the generated projects separate from production. In particular Laser Bolt's optional hand-authored taper and pulse controls are constants in the original shader and are not recovered by translation.

## Replay

Run from the repository root with Node 24 and Acorn 8 installed. If Acorn is unavailable, the experimental fallback uses Node 24's bundled copy with the flag below. The stage test also uses @napi-rs/canvas.

```sh
set -e
out=$(mktemp -d)
node --expose-internals android/migration/translator/survey.cjs
node --expose-internals android/migration/translator/check.cjs "$out"
for effect in laser-bolt energy-disc bullet-tracer
do
  node android/tests/fx-stages.cjs android/assets --draft "projectiles/$effect" "$out/$effect.pcm.json"
done
```

The harness checks the generated node against the original isolated shader and the manual node at every frame. It also compares the assembled result with PixelFX on base, light, alpha and final, including six shuffled reads per configuration. Stage runs use the default settings in four modes with eight seeks each and compare GIF and sheet bytes.

| Effect | Standalone frames across three configurations | Staged frames | Exports |
| --- | ---: | ---: | --- |
| Laser Bolt | 45/45 | 60/60 | Both exact |
| Energy Disc | 45/45 | 60/60 | Both exact |
| Bullet Tracer | 54/54 | 72/72 | Both exact |

## Limits and next steps

The survey finds direct textual shade calls in 89 of 244 effect files. Three pass the current compiler. The first rejection was a missing exported draw function for 38 files, a different number or placement of top-level calls for 40, a different callback shape for six, and an unsupported binding or declaration for two. Indirect helper calls are outside this count.

Only use this on reviewed source. It assumes pure numeric expressions, a single palette, a local axis-aligned box and the PixelFX conventions for time, random functions, white and noise. JavaScript branch expressions become eager field operations. Numeric exceptional values, mutable state, shadowing, side effects and arbitrary JavaScript semantics are not supported. Compilation alone is insufficient. The next useful targets are helper extraction, output records for color and lighting, and shared particle birth rules. Keep unsupported layers on their existing path.
