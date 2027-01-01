---
name: back-end
description: Add or change a game server call, a rule or a service. Use for apps/backend, packages/domain or services.
---
# Back end

1. Rules and numbers go in `packages/domain/rules/*.json`; the domain stays pure (no network, database or clock).
2. The server decides. Check who is calling and validate every field before doing anything.
3. The game server runtime is not Node: no newer-than-ES2018 features and no regular expression `replace`.
4. Add the call to `packages/domain/src/protocol.ts` so clients stay typed.
5. Treat text from a person or a model as untrusted: check it, strip secrets and limit its length before use.
6. Finish with `npm test` and `npm run test:backend`.
