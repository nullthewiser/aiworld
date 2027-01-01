# Guide for AI agents (and people)

## Before you say it is done
Run `npm run quality` and `npm test`. For service or deployment changes also run
`npm run stack && npm run test:stack && npm run test:zero-trust`. Report what you did not run.

## Rules
- Never silence a checker (no disable comments, ignore files for findings, or `NoWarn`). Fix the cause or ask.
- Never commit secrets. Keys come from the environment or a secret store; nothing secret goes in front-end code.
- Use a maintained library before writing your own. Check its licence (no proprietary or source-available runtime dependencies without asking).
- Define a thing once: rules and numbers are data in `packages/domain/rules`; shared .NET code is in `services/shared`.
- `packages/domain` is pure: no I/O, no clock, no framework. Pass time and randomness in.
- Depend on interfaces and pass implementations in, so tests can replace them.
- UI: Vue + Ionic components; logic lives outside views. Every screen passes the WCAG 2.2 AA checks.
- Tests: no timed waits, no regular expressions to find page elements; locate by role, label or text.
- Internal calls use mutual TLS and gRPC or HTTPS; browsers only talk to the gateway.
- Do not claim something works unless you ran it.

## Layout
| Path | What |
| --- | --- |
| `apps/web`, `apps/desktop`, `apps/xbox` | clients |
| `apps/backend` | authoritative Nakama module |
| `apps/bridge` | world adapters API |
| `services/` | .NET identity and gateway |
| `packages/` | domain rules, AI providers, simulation |
| `infra/stack`, `deploy/helm` | local stack and Kubernetes |
