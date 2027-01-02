# Contributing

Bronze rule for everyone, human or AI: prove it works, and never silence a checker.

## Branches (gitflow)

```mermaid
flowchart LR
  ai["ai/* (scratch, no CI)"] -- "promote.ps1 after local checks" --> feature["feature/*, fix/*"]
  feature -- PR --> develop
  develop --> release["release/x.y"]
  release -- PR --> main
  hotfix["hotfix/*"] -- PR --> main
  main -- "back-merge PR" --> develop
```

- `main` is what is released. `develop` is the next release and the default base for pull requests.
- `ai/*` triggers no pipeline. Agents iterate there, including docs, diagrams and skills.
  `pwsh scripts/promote.ps1` runs the checks and only then publishes the work as `feature/*`.
- `release/x.y` is cut from `develop` and then takes only release fixes, by pull request, which also go back to
  `develop`. Nobody pushes straight to `develop`, `release/*` or `main`.
- The full rules, including versions and working alongside other agents, are in [AGENTS.md](AGENTS.md#ways-of-working).

## Setup

Anything only a person can do (accounts, keys, certificates, approvals) has a guide in [docs/setup](docs/setup/index.md).

## Not a programmer?

Towns, models, textures and mods are welcome: see [Make things for the world](docs/modding.md).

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

## Ways to help
- **Levels:** run `npm run dev`, open `?edit`, click and drag places, save into `levels/`, then `npm test`.
- **Meshes** (`assets/meshes`, glTF .glb) and **sprites** (`assets/sprites`, PNG). Only your own work or CC0. List author and source in your pull request. Loading them in game is not built yet.
- **Code:** open an issue first for large changes.
- **Donations:** see the Sponsor button once it is set up.
- **Lending compute:** planned, not built. It will be opt-in with a visible off switch.

## Licence and your rights

The project is under the [PolyForm Noncommercial License 1.0.0](LICENSE).
By submitting a contribution you confirm you have the right to submit it, and you grant the project owner
a perpetual, worldwide, royalty-free right to use and relicense it, including in paid commercial licences.
You keep your copyright.
