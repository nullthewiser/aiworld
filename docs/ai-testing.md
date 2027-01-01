# Testing with AI

Money is only ever spent on purpose. Each tier runs only after the one before it passes.

| Tier | Command | Costs | What it checks |
| --- | --- | --- | --- |
| 1. Deterministic | `npm test` (every push) | nothing | rules, the character loop over a simulated week with a scripted model, spend caps |
| 2. Eval bookkeeping | `npm run evals:check` (every push) | nothing | every skill has cases; lists passes made out of date by an edit |
| 3. Local model | `npm run evals -- --model ollama` | nothing | skills and the character loop with a model on your machine |
| 4. Paid model | `AI_PAID=1 npm run evals -- --model haiku` | capped | the same with a pinned cheap hosted model |

## Controls
- Models are pinned in `evals/config.json`. Any other name is refused.
- A run stops asking after `maxCalls` calls or `maxUsd` dollars. The cap is checked before each call, so a run can
  pass it by one call. Also set a spend limit on the provider account, which is the only hard stop.
- In GitHub, paid evals run only from the `ai-evals` workflow, started by the repository owner. Create an environment
  named `paid-ai`, add yourself as a required reviewer, and put `ANTHROPIC_API_KEY` there and nowhere else.

## Out-of-date passes
`evals/lock.json` records the SHA-256 of what each suite judged and the model it passed with. Editing a skill, the loop
or the pinned model makes the pass out of date. Commit the updated lock after a run. `evals:check -- --require` fails
on out-of-date passes; use it before a release.

## Not built yet
Model tuning, more than one harness to choose from, telemetry for which skill or harness was used, the in-game skill
and workflow creator, and the screens comparing their cost and results. They are in the [backlog](backlog.md).

## Tests written by AI
Line coverage is held at 100%, but that only proves code ran. Check that tests notice broken code:

| Check | Command | What it does |
| --- | --- | --- |
| Mutation testing | `npm run test:mutation` (about 3 minutes) | breaks the rules one way at a time and fails under 90% caught |
| Lint | `pwsh scripts/quality.ps1` | refuses a test that accepts any error |

The `testing` skill tells an assistant how to write them. On 2027-01-01 the first run caught 82% with full line coverage;
stronger assertions and a fake store that no longer saves by accident raised it to about 91%. Not yet covered: screens
(`apps/web`), the .NET services, Pester, and the live-server suite, which still has tests that accept any error.
