# Lessons learned from PixelFX conversions

## Before writing a graph

Read the original update, draw and helper code together. List the clock, random draws, draw order, color rounding, actor inputs and exposed options. Identify which settings need a fallback. Check existing editable drafts before building new nodes.

## Debugging by symptom

| Observed symptom | What to do next | Regression check |
| --- | --- | --- |
| Magic Missile matched frame 0 and diverged on frame 1 | Trace the shared random cursor per simulation tick. Charge trials consume one draw on rejection and five on acceptance, including the particle seed. Independent per-particle seeds changed the whole trajectory. | [Replay seeds 6 and 19](magic.md). Seed 6 now matches through frame 6. Seed 19 exposes remaining overlap errors earlier. |
| Ricochet dust differed by a pixel on another seed | Preserve birth order and truncate each translucent write against the existing surface. A flattened dust layer loses intermediate rounding. | Check seed 42 as well as defaults, custom stone tint and reverse playback. Compare base and light separately. |
| Hit Flash's five-pixel center moved away from the rays at side 2 | Match numeric slot bounds to the source control. A size-based encoding rounded side 2 to a different position. Feed the field's signed rate port directly. | Check both stage sides across all line counts, plus a negative side through the reference factory. Compare saved forward pixels on shuffled seeks. |
| Bubbles passed forward playback but failed mirrored frame 11 | Check whether the dither threshold uses screen or source coordinates. Inspect pixel centers after fractional scaling. | Replay mirror at 125% and inspect frame 11 before the full stage suite. |
| Halo passed alone but its fixed profile cannot track a posed body | Keep the live reaction path. Test the isolated layer and the actor scene independently. Stock stamps in [Hit Flash](hit.md) also cannot follow pose edits. | Check all 60 posed Halo frames plus the standalone graph. Verify the original scene survives opening an isolated copy. |
| Rain Splash has errors across the whole puddle from frame 0 | Inspect shared water height and its neighboring samples before adjusting individual drops. Preserve the source order when translucent features overlap. This remains an open investigation. | [Compare all three seeds](rain.md) and record changed pixels per pass. |
| Adding Halo broke an unrelated phone test | The substring Orbit also matched Orbiting glint. Use exact accessible button names where names overlap. | Run the mobile gallery flow including Orbit and every new example. |
| A graph works in the lab but fails validation on integration | Validate the serialized file against the target checkout. Magic Missile briefly needed 58 nodes against a 56-node limit. Combine compatible rules and check lower-memory fallback. | Run the draft command and low-memory tests. Keep device budgets intact. |

## Handoff and integration

1. Save the editable graph and a short Markdown handoff in this directory. Include the base commit, options, seeds, replay command, exact matching count, first mismatch by frame and pass, and unresolved work. Include any required experimental patch and its removal command. Avoid references to temporary lab paths.
2. Run the comparison from the repository root. For example, the following known-good graph should match all 60 frames per seed.

   ```sh
   node android/tests/fx-draft.cjs holy/halo android/examples/Halo.pcm.json haloSeed 5 7 42
   ```

3. Recheck after merging. Run the original regressions and desktop shader comparisons. For registered graphs run the targeted stage check below with the canvas dependency installed. Compare shuffled seeks against saved forward pixels. Two renderers seeking together can share the same bug.

   ```sh
   node android/tests/fx-stages.cjs android/assets water/bubbles impacts/ricochet holy/halo
   node --test android/tests/low-memory-fx.test.cjs
   ```

4. Verify custom options, reverse playback, lighting, transparency, transforms, GIF and sheet bytes. Test Open original, Open graph, Apply, Cancel and Undo with unrelated layers present. Check phone layouts and the packaged assets. Record skipped checks explicitly. Leave unverified drafts outside the production registry.

### Adding field outputs

Existing formulas can already use new signal names as local variables. In Hit Flash, reading outRed, outGreen and outBlue unconditionally would change older indexed formulas. Use an unambiguous opt-in and exercise both paths in `node --test android/tests/fields.test.cjs`.

### Keep experimental graphs reproducible

When a worker needs a new operator, keep the last stock-compatible graph available. Save the variant separately with a minimal engine patch. Rebase the patch after other renderer changes, check that applying and reversing it leaves a clean tree, and rerun the variant against that combined engine. Magic Missile's cursor test passed 450 offsets while the rendered frames still differed. Always check both.

### Checking standalone exports before registration

Run `node android/tests/fx-draft.cjs --audit holy/halo android/examples/Halo.pcm.json haloSeed 5` as a control. The audit compares repeated out-of-order draft reads against saved forward pixels and independently encodes the graph and reference as GIF and sprite sheet. An empty seek failure list indicates repeatability only. Check matching frames, warnings and export equality separately. A canvas or alignment mismatch skips export comparison. Stage transforms and live actors still require separate tests.

### Mirrored layers

Damage Number shadows and Sleep motes matched standalone and failed mirrored frame 0. For dithering applied by the source painter, use `bayer(screenX,py)` in fields and `screenDither: true` for particle plots and paint. Leave object-local patterns in local coordinates. Run the isolated stage command in [Sleep](sleep.md) before registering a front layer. It excludes the actor and background and tests the draft's own palette.

### Compiler regression fixtures

Do not use the live recipe as its own expected value after replacing a formula. Freeze the earlier field, isolate the original painter call and compare both with the generated output. Filter by bounds when a helper draws extra shapes, as in Sunburst. Check source constants exposed as mobile controls separately. The [converter](translator/README.md) includes these checks.
