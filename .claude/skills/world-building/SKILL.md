---
name: world-building
description: Add or change a place, building, model or level in the Town or the Luanti world. Use for any world content.
---
# World building

1. Read `docs/build.md`. Reuse a ready-made pack or generator before modelling anything.
2. Check the licence. Record source and licence in a `LICENSE` file beside the files. Refuse content without one.
3. Places live in `levels/town.json` (name, x, z, colour, optional model from `apps/web/public/models/`). A new place also needs an action in
   `packages/domain/rules/mind.json` and its name in each language, or characters will not go there.
   The block world builds the same places: copy `levels/town.json` into `adapters/luanti/creature_bridge/`.
4. Keep the four starting places: grove, lodge, pond and dam.
5. Keep share-alike content (CC BY-SA, GPL) in its own folder; never mix it into the app's own files.
6. Run `npm test` and `npm run test:e2e`, and look at the world screen.
