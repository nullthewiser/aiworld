# Guide for AI agents (and people)

## Branches
- Work on `ai/<topic>`. It triggers no pipeline, so iterate there: code, tests, docs, diagrams, this file and skills.
- When it is done, run `pwsh scripts/promote.ps1`: it runs the checks and publishes `feature/<topic>` only if they pass.
- Pull requests go to `develop`. Only `release/` and `hotfix/` target `main`. See CONTRIBUTING.md.

## Before you say it is done
Run `npm run affected`, `pwsh scripts/quality.ps1` and `pwsh scripts/ci/test.ps1`. For service or deployment changes also run
`npm run stack && npm run test:stack && npm run test:zero-trust`. After changing rules or their tests, run
`npm run test:mutation`. Report what you did not run.
Skills: `pr-review` before a pull request, `rca` for any failure, then `bug-fix` (in `.claude/skills/`).

## AI spend
Default tests are free and deterministic: never call a paid model from them. Paid evals need `AI_PAID=1` and are
run only when the owner asks (`docs/ai-testing.md`). After changing a skill or the character loop, say that its eval
is out of date, or run it with a local model. A new skill needs a suite in `evals/suites/`.

## Rules
- Never silence a checker (no disable comments, ignore files for findings, or `NoWarn`). Fix the cause or ask.
- Never commit secrets. Keys come from the environment or a secret store; nothing secret goes in front-end code.
- Use a maintained library before writing your own. Check its licence (no proprietary or source-available runtime dependencies without asking).
- Define a thing once: rules and numbers are data in `packages/domain/rules`; shared .NET code is in `services/shared`.
- `packages/domain` is pure: no I/O, no clock, no framework. Pass time and randomness in.
- Depend on interfaces and pass implementations in, so tests can replace them.
- UI: Vue + Ionic components; logic lives outside views. Every screen passes the WCAG 2.2 AA checks.
- Tests must fail when the code is wrong, not only run it: follow the `testing` skill.
- Tests: no timed waits, no regular expressions to find page elements; locate by role, label or text.
- Internal calls use mutual TLS and gRPC or HTTPS; browsers only talk to the gateway.
- Pipeline scripts are PowerShell 7 with Pester tests. Coverage is 100% and complexity at most 10.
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
