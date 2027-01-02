# Community AI Creature (working name)

[![ci](https://github.com/nullthewiser/aiworld/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/nullthewiser/aiworld/actions/workflows/ci.yml) [![accessibility](https://github.com/nullthewiser/aiworld/actions/workflows/accessibility.yml/badge.svg?branch=main)](https://github.com/nullthewiser/aiworld/actions/workflows/accessibility.yml) [![publish](https://github.com/nullthewiser/aiworld/actions/workflows/publish.yml/badge.svg?branch=main)](https://github.com/nullthewiser/aiworld/actions/workflows/publish.yml) [![infra](https://github.com/nullthewiser/aiworld/actions/workflows/infra.yml/badge.svg?branch=main)](https://github.com/nullthewiser/aiworld/actions/workflows/infra.yml) [![WCAG 2.2 AA: automated checks](https://img.shields.io/badge/WCAG_2.2_AA-automated_checks-blue)](apps/web/e2e/a11y.spec.ts) [![License: PolyForm Noncommercial](https://img.shields.io/badge/license-PolyForm_Noncommercial_1.0.0-orange)](LICENSE)

One TypeScript simulation, shown on web, mobile (Capacitor) and desktop (Electron).

Needs Node 24 or newer (Capacitor 9).

    npm install
    npm test          # Mocha
    pwsh scripts/quality.ps1   # audits, analyzers, linters and security scans (needs PowerShell 7 and Docker)
    npm run dev       # web
    npm run desktop   # Electron

Mobile (needs Android Studio, or Xcode on a Mac):

    cd apps/web && npx cap add android && npm run sync && npx cap open android

Layout: `packages/core` (rules), `apps/web` (Vue + Ionic), `apps/desktop` (Electron).
The web app shows the server's animal, or simulates one locally when no server answers.
Installers are built by electron-builder (`npm run dist`). See `docs/`.

The aim is a lived-in world, not a terminal: characters travel, study, work and build, and nothing is instant. See
[the world is the interface](docs/world-design.md).

## Documentation

- **Play on your computer:** [desktop app](docs/local-mode.md) · [Windows test checklist](docs/windows-test.md)
- **Release:** [release guide](docs/release-guide.md) · [checklist](docs/gtm-checklist.md) · [go-to-market handoff](docs/gtm-handoff.md) · [launch gaps](docs/launch-gaps.md)
- **Run it:** [MVP status and try-it steps](docs/mvp.md) · [local stack](docs/stack.md)
- **Performance and cost:** [load tests](docs/performance.md) · [hosting costs](docs/costs.md)
- **What is left:** [backlog](docs/backlog.md)

Start with [getting started](docs/getting-started.md). Also: [architecture](docs/architecture.md), [local stack](docs/stack.md), [security](docs/security.md), [changing the rules](docs/rules.md), [privacy](docs/privacy-and-social.md), [prerequisites](docs/prerequisites.md), [AI setup](docs/ai.md), [dependencies](docs/dependencies.md), [CI/CD](docs/ci-cd.md), [platforms](docs/platforms.md).

## Licence

Free for noncommercial use. Commercial use needs a paid licence: see COMMERCIAL.md.

## Run and deploy

- Local: `docker compose up --build`, then http://localhost:8080
- Local Terraform or OpenTofu: `terraform -chdir=infra/local init` then `apply` (port 8081)
- Cloud and cluster: `pwsh scripts/deploy.ps1` lists the targets; see [deployment targets](docs/deploy.md)
- AWS emulator (Moto): `docker compose --profile cloud up`. The app does not use AWS services yet.
- CD: tags deploy when `DEPLOY_HOST`, `DEPLOY_USER=deploy` and `DEPLOY_SSH_KEY` are set.
- Self-hosting with Gitea: see `docs/ci-cd.md`.
- Mobile and desktop builds are unsigned. Store releases need signing certificates.
- Local HTTPS is on port 8443 with a self-signed certificate. For remote Terraform state, see `backend.tf.example` in
  `infra/aws` or `infra/gcp`.
