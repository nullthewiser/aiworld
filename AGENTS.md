# Guide for AI agents (and people)

## Ways of working
We use gitflow. `ai/` branches sit in front of it so that work in progress does not congest CI.

| Branch | For | How it changes | CI |
| --- | --- | --- | --- |
| `ai/<version>` | scratch work | push freely | none |
| `feature/*`, `fix/*` | work that is ready | `pwsh scripts/promote.ps1` from `ai/`, then a pull request | on the pull request |
| `develop` | the next release | merged pull requests only | yes |
| `release/x.y` | release readiness | cut from `develop`; fixes only, by pull request | yes, and builds installers |
| `main` | what is released | pull requests from `release/` or `hotfix/` only | yes |

- **Only `develop`, `main` and `release/x.y` live on.** `ai/`, `feature/`, `fix/` and `hotfix/` branches are deleted
  once merged. Delete your own the same day.
- **Never** push straight to `develop`, `release/` or `main`, and never push to one to get a build.
- **Versions** are the owner's. 0.1 is the MVP and 0.2 is post-MVP. Do not invent another.
- **One scratch branch per version.** Do not scatter a version across several `ai/` branches.
- **A release that is cut is closed to features.** New work goes to the next version. Fixes to a release go back
  into `develop` too.
- **Open a pull request only when the version is ready for it.** Never open one into `develop` for the next version
  while `develop` still holds the current release.
- **Several agents:** each version has one owner. Claim work in `docs/backlog.md` on `ai/coordination`, and never push
  to a branch someone else owns.
- **Bulk work:** write in batches. End each batch with `npm run check` (no Docker needed) and push only what passes. Run the
  full checks once, before promoting.
- **Do not stop on a blocker.** Set it aside, say what it waits on in `docs/backlog.md`, and carry on with the rest.
- **Do what was asked.** Ask before deleting branches, closing or merging pull requests, or changing a release.
- **Report plainly:** say which version and branch you mean, and keep the two versions apart.

## Finishing a release
- **Finish the whole release.** Whoever owns a version closes everything in its scope, including what getting it to
  people needs, and takes no work from another version. Nothing is left out to call it done.
- **Do not wait on the owner** for what does not need them. Keep going while they test, and gather what only they can
  do into one list (`docs/gtm-handoff.md`).
- **The owner tests a proper release build only:** from `release/x.y`, carrying that version number, from the
  pipeline. Do not ask them to test an older or differently numbered build.
- **Anything only a person can do gets a step-by-step guide in `docs/setup/`,** not just a message in a chat.
- **Everything lives in GitHub:** code, documentation and instructions; builds are pipeline artifacts. Do not hand
  over files any other way.
- **Status in plain words:** what is done, what is not, and what the owner must do, each with its version, branch and
  pull request. Check the branch and version before saying either.

## Before you say it is done
On `ai/`, this is due before promoting, not after each change.
Run `npm run affected`, `pwsh scripts/quality.ps1` and `pwsh scripts/ci/test.ps1`. For service or deployment changes also run
`npm run stack && npm run test:stack && npm run test:zero-trust`. After changing rules or their tests, run
`npm run test:mutation`. Report what you did not run.
Skills: `pr-review` before a pull request, `rca` for any failure, then `bug-fix` (in `.claude/skills/`).

## AI spend
Default tests are free and deterministic: never call a paid model from them. Paid evals need `AI_PAID=1` and are
run only when the owner asks (`docs/ai-testing.md`). After changing a skill or the character loop, say that its eval
is out of date, or run it with a local model. A new skill needs a suite in `evals/suites/`.

## Coding standards
- **Plain words** in messages, docs and status. Say what is done, what is not, and what was not run.
- **One library, used as is.** Never a second implementation per language; other languages get a generated build or a
  thin wrapper that is the same for every library. Reusable code lives in `nullthewiser/packages`.
- **Search before writing.** If a helper, rule or type exists, use it. If two places need it, move it to one.
- **Small pieces:** a function fits on a screen (60 lines), a file in 300, and complexity stays at 10 or less.
- **Data over code:** numbers, lists and wording are data (`rules/`, `messages/`), in all three languages.
- **Every feature arrives complete:** rule, screen or call, wording, a test that fails when it is wrong, and its backlog
  row. A row is `source done` only when someone can use it; otherwise it is `partial` and says what is missing.
- **Setup a person must do** is written in `docs/setup/`.
- **Tests compare values, not whole engine objects:** a failed deep comparison of a 3D scene exhausts memory.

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

## No slop
Each of these has been broken here before. Most fail a check; the rest are for review.

| Rule | Checked by |
| --- | --- |
| Use the library or framework that does it: VueUse (timers, listeners, gamepad, storage), Ionic, tabbable, the server's schema validation, `node:timers/promises`, write-file-atomic | ESLint bans hand-written timers, listeners and randomness in the web app |
| One copy of a thing, across platforms and tests. A fake builds on the real code where there is one | jscpd, threshold zero |
| No unused files, exports or packages | knip |
| Tests wait for a condition, never for time; no regular expressions or HTML strings in tests of a screen or a browser; find by role, label or text | ESLint: `apps/web/test`, `e2e`, browser scripts, Maestro flows |
| Every test file is run by `npm test` and by CI | review: look at the test command |
| C++, C# and PowerShell pass their analyzers with warnings as errors | clang-tidy, .NET analyzers, PSScriptAnalyzer |

A new kind of slop found in review gets a lint rule in the same change. Write several fixes, then check once: one
pull request for a batch costs one CI run.

## Layout
| Path | What |
| --- | --- |
| `apps/web`, `apps/desktop`, `apps/xbox` | clients |
| `apps/backend` | authoritative Nakama module |
| `apps/bridge` | world adapters API |
| `services/` | .NET identity and gateway |
| `packages/` | domain rules, AI providers, simulation |
| `infra/stack`, `deploy/helm` | local stack and Kubernetes |
