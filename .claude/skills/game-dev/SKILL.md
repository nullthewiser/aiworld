---
name: game-dev
description: Change how characters, needs, jobs, the economy or the 3D scene behave.
---
# Game development

1. Put balance numbers in `packages/domain/rules/game.json` and keep it matching its schema.
2. Never score family shape, and keep new settings private by default.
3. The AI may only choose among allow-listed actions, and rules take over when it cannot.
4. Things take time and cost coins; do not add instant or free shortcuts.
5. Test with a fixed clock and seed, so results are the same every run.
6. Check `docs/guidelines.md` for what characters may and may not do.
