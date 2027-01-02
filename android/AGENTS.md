# PixelFX migration

Before any PixelFX conversion or integration, read [Lessons learned](migration/LESSONS-LEARNED.md), the [roadmap](PIXELFX-ROADMAP.md) and the relevant draft handoff. Resume the latest working graph. Check current source and tests because older notes may describe a fixed issue.

When delegating into isolated directories, give every worker these files and the same base commit. Keep experimental edits separate. The integrator owns shared renderer changes, registration, release checks and pushes to mobile.

When a mistake recurs or a hard-to-find issue is resolved, update the relevant lesson in the same change as the fix or handoff. Record the symptom, evidence, corrective action and regression check. Distinguish hypotheses from verified causes. Keep one-off progress in the effect handoff.
