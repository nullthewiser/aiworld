# Contributing

Bronze rule for everyone, human or AI: prove it works, and never silence a checker.

## Branches (gitflow)

```mermaid
flowchart LR
  ai["ai/* (local only, no CI)"] -- "promote.ps1 after local checks" --> feature["feature/*, fix/*"]
  feature -- PR --> develop
  develop --> release["release/x.y"]
  release -- PR --> main
  hotfix["hotfix/*"] -- PR --> main
  main -- "back-merge PR" --> develop
```

- `main` is what is released. `develop` is the next release and the default base for pull requests.
- `ai/*` triggers no pipeline. Agents iterate there, including docs, diagrams and skills.
  `pwsh scripts/promote.ps1` runs the checks and only then publishes the work as `feature/*`.

## Before a pull request

1. Install Node 24, PowerShell 7 and Docker.
2. `npm ci`
3. `npm run affected` for fast feedback, then `pwsh scripts/quality.ps1` and `pwsh scripts/ci/test.ps1`.
4. Ask your AI tool to run the `pr-review` skill and resolve every finding.
5. Fill in the pull request template. The `pr` check validates it.

## The bar

- Coverage must be 100% for old and new code; projects without tests fail the build.
- Functions: cyclomatic complexity 10, depth 3, 60 lines. Files: 300 lines.
- Changes over 800 lines (not counting generated files) must be split.
- Suppression comments and `NoWarn` are rejected.

The bar is ahead of parts of the existing code. See `docs/backlog.md` for what is still failing.

## Licence

Contributions are accepted under the [PolyForm Noncommercial License 1.0.0](LICENSE).
