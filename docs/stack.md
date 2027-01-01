# The local stack

Needs Docker Desktop (Windows) and Node 24.

    npm ci
    npm run stack               # add -- --telemetry for Grafana on port 3001 (user admin, password GRAFANA_PASSWORD in infra/stack/.env)
    npm run test:stack          # needs: npx playwright install chromium
    npm run stack -- down

Open http://localhost:8080 (port 8443 also serves HTTPS with a self-signed certificate; sign-in uses port 8080). Traefik forwards to the gateway, which serves the web app, handles sign-in cookies and passes `/auth` to the identity server. Nakama and PostgreSQL are not exposed.

Secrets are generated into `infra/stack/.env` (ignored by git) on first run.

## Desktop app against the stack
    npm run build
    npm run desktop:stack

Without `--url` (plain `npm run desktop`) the desktop app runs offline with its bundled screens.

## Light or full
| Command | Runs |
| --- | --- |
| `npm run stack` | edge, gateway, sign-in, game server, database, certificates |
| `npm run stack -- --telemetry` | the same plus Grafana, logs, traces and metrics |

## Starting over
`npm run stack -- down` keeps your data. `docker compose -f infra/stack/compose.yaml --env-file infra/stack/.env down -v` deletes it, including the internal certificate authority.

## Social sign-in
A test sign-in is on by default (`DEV_LOGIN=false` turns it off). For real providers add `<PROVIDER>_CLIENT_ID` and `<PROVIDER>_CLIENT_SECRET` to the `.env` file and register this redirect address with each:

| Provider | Redirect address |
| --- | --- |
| Microsoft | `http://localhost:8080/auth/callback/login/microsoft` |
| Google | `http://localhost:8080/auth/callback/login/google` |
| Facebook | `http://localhost:8080/auth/callback/login/facebook` |

These have not been tried with real accounts.

## Before putting it on the internet
By default this stack is for local use: plain HTTP on your machine, token keys that change on restart, and a test sign-in. Internal traffic is already mutual TLS. For a public server see [security](security.md#going-public); database migrations are still to be added.
