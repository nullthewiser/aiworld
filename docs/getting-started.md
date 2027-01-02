# Getting started

Read [prerequisites](prerequisites.md) first.

## First run
    npm ci
    npx playwright install --with-deps chromium
    npm run build
    npm test              # unit and integration
    npm run test:e2e      # browser test
    npm run server        # http://localhost:8080

For live reload, keep `npm run server` running and start `npm run dev` in a second terminal.

## Backend (accounts, points, economy)
    npm run backend        # builds the module, starts PostgreSQL and Nakama in Docker
    npm run test:backend   # starts and removes its own copy with Testcontainers; stop `npm run backend` first

The web app's Create tab uses this backend. For another server set `VITE_NAKAMA_HOST`, `VITE_NAKAMA_PORT`, `VITE_NAKAMA_KEY` and `VITE_NAKAMA_SSL=true` before building.

Nakama console: http://localhost:7351 (`admin` / `password`, local only). Rules and design: [architecture](architecture.md).

## Everyday commands
| Command | Does |
| --- | --- |
| `npm run affected` | tests only what your change touches (needs Git history and a `develop` branch) |
| `npm run ai:check` | checks your AI providers ([AI setup](ai.md)) |
| `npm run test:e2e:ai` | browser tests with a real model |
| `npm run regression` | everything, ignoring the cache |
| `npm run dist` | desktop installer for your OS |
| `docker compose up --build` | run in a container |

## Editors
- VS Code: open the folder, press F5, pick a configuration.
- Visual Studio: open `creature.slnx`, choose a startup project.

## Edit the town
Add `?edit` to the address, click a place, drag the arrows, then download `town.json` into `levels/`.

## Branches
Work on `feature/*`, merge into `develop`, cut `release/*`, tag `v1.2.3` to publish.

## Troubleshooting
- Capacitor says Node is too old: upgrade to Node 24.
- Playwright cannot find a browser: run the install command above, or set `CHROMIUM_PATH`.
- Port 8080 is busy: `PORT=8090 npm run server` (live reload expects 8080).

Next: [CI/CD](ci-cd.md), [platforms](platforms.md), [dependencies](dependencies.md), [backlog](backlog.md).
