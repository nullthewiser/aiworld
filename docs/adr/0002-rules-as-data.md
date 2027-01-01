# 2. Rules and policies as data

**Status:** accepted, 2026-12-31

**Decision:** numbers and policies live in JSON with JSON Schemas; JsonLogic (MIT) evaluates conditions. It runs synchronously inside Nakama's ES5 runtime.

**Consequences:** tuning needs no code change, only a rebuild. Tests reject files that break the schema.
