# 1. Use Nakama for accounts, wallet and leaderboards

**Status:** accepted, 2026-12-31

**Context:** we need social login, saved state, points and an economy without building them.

**Decision:** Nakama (Apache-2.0) with PostgreSQL. Game rules stay in `packages/domain`, so the backend can be replaced.

**Consequences:** the module must compile to synchronous ES5. Google, Apple, Facebook, Steam and Game Center sign-in are built in; GitHub and Discord would need custom authentication. Achievements are our own data-driven rules, using json-logic.
