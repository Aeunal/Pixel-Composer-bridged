# Offline PixelFX shade conversion

The compiler reads the original PixelFX JavaScript with Acorn 8 and emits editable Math Field assignments. The Android editor uses the generated formulas in four existing graph recipes. It needs neither Acorn nor the PixelFX player to render these fields. Previously saved documents retain their formulas.

## Reproduce

Run from the repository root with Node 24. Install Acorn 8 in the development environment, or use Node 24's bundled parser with the flag below. The optional stage checks require `@napi-rs/canvas`.

```sh
node --expose-internals android/migration/translator/survey.cjs
node --expose-internals android/migration/translator/convert.cjs --stage
```

The default conversion run verifies the checked-in files. Append `--write` on a clean branch to regenerate the application formulas, subgraphs and examples. Review the resulting diff before committing. Generation writes files before all checks complete. The survey lists syntactic candidates and first rejection reasons in [survey.json](survey.json). Reviewing the palette, inputs and drawing order remains necessary. A candidate alone never enables a new app recipe.

## Full graphs with a translated layer

[Catalog bindings](catalog.cjs) map source options, palette indices and node IDs onto existing wiring. The remaining layers are hand-authored. The test compares each translated layer to the isolated original painter and to the [pre-conversion formulas](manual.json). It then compares all four output passes of the complete graph to PixelFX, including six shuffled reads per configuration. Stage runs cover normal, mirrored, rotated and transparent layers, including 125% scale, 32 shuffled reads per effect and byte comparisons of both exports.

| Graph | Translated field | Standalone frames, three settings | Staged frames | GIF and sheet |
| --- | --- | ---: | ---: | --- |
| [Laser Bolt](../../examples/Laser-Bolt.pcm.json) | Tapered plasma | 45/45 | 60/60 | Exact |
| [Energy Disc](../../examples/Energy-Disc.pcm.json) | Hooked teeth and hub | 45/45 | 60/60 | Exact |
| [Bullet Tracer](../../examples/Bullet-Tracer.pcm.json) | Banded heat | 54/54 | 72/72 | Exact |
| [Sunburst](../../examples/Sunburst.pcm.json) | Five-fold corona | 360/360 | 480/480 | Exact |

Bullet Tracer uses stops 1–8 of its nine-color palette. Laser Bolt's taper width, pulse rate and wave amplitude and Sunburst's ring and core controls remain editable. [Guard tests](guards.cjs) compare non-default edits to the previous formulas.

## Partial projects

These are reusable static parts. They do not replace their animated source effects. The test renders each static graph once per configuration and compares it against the selected original shade calls on every source frame. It checks the source bounds and invocation order.

| Project | Included | Missing | Isolated comparisons |
| --- | --- | --- | ---: |
| [Clouds](clouds-moon.pcm.json) | Moon and lunar seas | Moving clouds, silver edges and halos | 1,080 |
| [Hologram](hologram-metal.pcm.json) | Projector housing | Lens, projection, glitches and lights | 360 |
| [Energy Core](energy-core-metal.pcm.json) | Plinth and emitter cap | Plasma, cage, rings, arcs and lighting | 216 |

## Coverage and limits

Of 244 files, 89 contain direct shade calls. The scan identified eight supported layers in seven effects. The other 82 direct users need more work. Files that invoke shaders only through imported helpers are outside this count.

The compiler targets reviewed numeric expressions and simple returns or terminal color writes in a single top-level shade call per named function. It assumes PixelFX clock, palette and noise conventions. It does not implement arbitrary JavaScript semantics. Eager numeric evaluation, exceptional values, mutable captures, conditional spawns, overlapping writes and lighting need independent review. Never register a partial effect. Source credit and license details are in the bundled [PixelFX notices](../../assets/pixelfx/NOTICE.md) and original effect source headers.
