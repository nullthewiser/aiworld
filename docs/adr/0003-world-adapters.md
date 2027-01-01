# 3. Several worlds behind one bridge

**Status:** accepted, 2026-12-31

**Decision:** Luanti and Hyperfy are both supported. Each has an adapter that speaks `apps/bridge/openapi.json`. Our rules and saved state stay outside the world engines.

**Crosses between worlds:** identity, characters, what they say, progress. **Does not:** buildings and scenery.

**Licences:** Luanti is LGPL-2.1. Hyperfy is GPL-3.0, so its adapter must be a separate GPL-3.0 package that only talks to us over the network. Have this checked before release.
