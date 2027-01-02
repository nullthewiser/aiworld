---
name: api
description: Add or change something other programs call: a game server call, the world bridge, API key permissions or events. Use for anything a script, adapter or webhook touches.
---
# API

1. A new game server call goes in `packages/domain/src/protocol.ts`, so every client stays typed.
2. Decide which key permission allows it (`keyScopes` in `packages/domain/rules/access.json`). A call in
   none of them is refused to keys. Never let a key spend money, hire, accept work or change settings.
3. Validate every field on the server and limit its size. Text from outside is untrusted.
4. Events and actions use the shared names in `docs/events.md`.
5. The world bridge publishes OpenAPI; keep signed requests working (`docs/integrations.md`).
6. Update `docs/api-keys.md`, then run `npm test`.
