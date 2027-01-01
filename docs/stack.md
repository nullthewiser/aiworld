# The local stack

Needs Docker Desktop (Windows) and Node 24.

    npm ci
    npm run stack               # add -- --telemetry for Grafana on port 3001 (user admin, password GRAFANA_PASSWORD in infra/stack/.env)
    npm run test:stack          # needs: npx playwright install chromium
    npm run stack -- down

Open http://localhost:8080 (HTTPS with a self-signed certificate on 8443, though sign-in uses port 8080). Traefik forwards to the gateway, which serves the web app, handles sign-in cookies and passes `/auth` to the identity server. Nakama and PostgreSQL are not exposed.

Secrets are generated into `infra/stack/.env` (ignored by git) on first run.

## Social sign-in
A test sign-in is on by default (`DEV_LOGIN=false` turns it off). For real providers add `<PROVIDER>_CLIENT_ID` and `<PROVIDER>_CLIENT_SECRET` to the `.env` file and register this redirect address with each:

| Provider | Redirect address |
| --- | --- |
| Microsoft | `http://localhost:8080/auth/callback/login/microsoft` |
| Google | `http://localhost:8080/auth/callback/login/google` |
| Facebook | `http://localhost:8080/auth/callback/login/facebook` |

These have not been tried with real accounts.

## Before putting it on the internet
This stack is for local use: plain HTTP, development keys that change on restart, and a test sign-in. Production needs HTTPS, signing certificates (`Certificates__Encryption`, `Certificates__Signing`, `Certificates__Password`), `ASPNETCORE_ENVIRONMENT=Production` and database migrations.
