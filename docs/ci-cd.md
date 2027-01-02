# CI/CD

| Pipeline | Trigger | Runs |
| --- | --- | --- |
| ci | pull request (so `feature/**` runs once), `release/**`, `hotfix/**` | only what the change affects, plus a container smoke test |
| ci | `develop`, `main` | all tests (unchanged results come from cache) |
| release | `release/**`, `v*` tags | full regression with no cache, then all targets in parallel; a newer push replaces a running branch build; tags also publish the desktop builds (branches rehearse it) and deploy |
| providers | weekly, and when the provider list changes | checks each cloud AI address still answers, without a key |
| pages | changes in `docs/` | builds the documentation and keeps it as an artifact; publishes from `main` |
| infra | changes in `infra/` | OpenTofu format and validate, per target |
| runner-images | `docker/` changes, weekly | job container images |

## Cutting a release
1. Branch `release/x.y` from `develop`. Each push runs the full regression and builds every target.
2. When it is green, tag it: `git tag v0.1.0-beta.1 && git push origin v0.1.0-beta.1`. A suffix makes it a
   pre-release: it is not "latest", container images keep their own tag, and it is never deployed.
3. Fix problems found in testing on the release branch and tag `beta.2`, and so on.
4. Merge the release branch into `main`, tag `v0.1.0` there, and merge `main` back into `develop`.

## Test pyramid
| Layer | Where | Covers |
| --- | --- | --- |
| Unit | `packages/core/test` | simulation rules, level files |
| Integration | `apps/server/test` | HTTP API |
| Syntax check | desktop | `main.js` parses |
| End to end | `apps/web/e2e` | page and 3D canvas in Chromium |
| Smoke | `ci` container job | built image answers |

No tests yet run on Android, iOS, Electron or Xbox; release only builds them.

## Change detection
Turborepo compares with the pull request base, or `develop`. A change to `levels/`, the lockfile or root config runs everything. Docs-only changes run no package tasks.

## Job images
After `runner-images` has run, set `CI_E2E_IMAGE` to the published `ci-e2e` name. Android on self-hosted runners can use `ci-android`.

## Retention
Artifacts are kept 30 days (public GitHub repos allow up to 90). Files attached to a release stay until deleted.

## Gitea
1. `docker compose -f infra/gitea/compose.yaml up -d` and finish setup at port 3000, using your machine's network address as the base URL.
2. Copy a runner token, then `GITEA_URL=http://<address>:3000 RUNNER_TOKEN=... docker compose -f infra/gitea/compose.yaml --profile runner up -d`.
3. macOS and Windows jobs need runners on those machines, labelled `macos-latest` and `windows-latest`.

## Security
Do not attach self-hosted runners to the public GitHub repo: a pull request from a fork can run code on them. The Gitea runner mounts the Docker socket, so use it only for trusted code.

## Windows
The `windows` job runs the unit and pipeline tests on Windows, the .NET tests inside a Windows container
(`pwsh scripts/ci/windows.ps1`, with Docker Desktop switched to Windows containers), and builds the Xbox package.
Gitea needs its own Windows runner: set the `WINDOWS_RUNNER` variable to its label, or the job is skipped.

## Testcontainers
The identity tests start a real PostgreSQL and `npm run test:backend` starts the game server and its database, each
with [Testcontainers](https://testcontainers.com/). Both need Docker, and remove what they start.

## GitLab, Azure DevOps and AWS CodeBuild
`.gitlab-ci.yml`, `azure-pipelines.yml` and `buildspec.yml` run the quality gate and unit tests through the same
PowerShell scripts. They are narrower than the GitHub and Gitea pipeline (no stack, Kubernetes, Windows or
release jobs), and **none has been run** on its service yet.
