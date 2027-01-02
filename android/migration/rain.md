# Rain Splash migration draft

The portable editable project is `Rain-Splash.pcm.json`. It uses the particle formula limits and end-offset slots already added for Bubbles. No reference player or frame assets are needed for playback.

The graph contains the translucent puddle, reflection and distant rim, both crown walls, falling main drops, impact flashes, crown and lamp lighting, near ripple crests, and fine rain with small impact ripples. The original palette and seed are preserved as graph colors and `rainSeed`. The additional `puddleRadius` and `puddleSquash` variables control the editable layout.

## Verification

The engine validates and renders the saved graph. From the repository root, run `node android/tests/fx-draft.cjs water/rain-splash android/migration/Rain-Splash.pcm.json rainSeed 9 7 42` to compare all 72 frames for each of seeds 9, 7, and 42 against the reference on base, light, alpha, and final passes. Every sampled frame differs. For seed 9 the first failing frame is 0. It differs by 499 base pixels, 189 light pixels, 432 alpha pixels, and 551 final pixels. The peak base difference appears at canvas coordinate (119, 44), where the reference is white and the graph shows translucent puddle.

## Remaining work

1. Add the sum of the eight expanding swells and the difference between adjacent x samples. Evaluate row and distance cutoffs exactly and apply the resulting color and perturbation to the lamp reflection. Retain byte-truncated blending between the puddle, sky tint, and swell tint.
2. Add the crown-tip ballistic beads and one-shot secondary rings after landing. The Water Jet bead plotting code covers pixel and shaded two-by-two droplet forms and their velocity-aligned tail.
3. Add the rebound jet and its pinched-off bead. Test color ordering where individual drops and their glow overlap. The reference interleaves streak, impact, crown, spray, and rebound per drop before painting the main rings, while the draft batches these features separately.
4. Verify default and alternate seeds, alternate palettes, reverse seeks, and full transformed-stage GIF and sheet parity before adding a verified recipe registry entry.
