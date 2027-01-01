# Gap audit (January 1, 2027)

Every request so far, checked against the code. **Built** means it runs and has tests or was checked on the
local stack. **Partial** means part works. **Open** means there is no working code. The detail is in the
[backlog](backlog.md).

## Shallow spots: things that look more finished than they are

| What you might assume | What is really there |
| --- | --- |
| Open world to explore and build | A field with four landmarks, drawn from `levels/town.json`. Its only editor moves landmarks (`?edit`); no building |
| Location, camera, microphone, biometrics | Plugins are listed as dependencies. No screen or code uses them |
| Two world engines | One built-in town. The Luanti adapter is not linked to accounts or AI; Hyperfy and VR do not exist |
| Steam and Xbox | Workflow steps and an app shell. Never published or run on hardware |
| Android and iOS | Built only on release tags, and there has been no release. No server address setting |
| GitHub and Gitea parity | Gitea would read the same workflow files. They have never run on Gitea |
| Release downloads, checksums, attestation | Written; no release has run them |
| Cloudflare | Validated Terraform and stand-in tests; never applied to an account |
| AI savings | Only reused answers are counted |
| AI loop | Senses only its own needs and memory; runs only where you start it |
| Translations | English, French and Spanish; no native speaker has reviewed them |

## By area

| Area | State |
| --- | --- |
| Web app, desktop app, local stack, sign-in with test users | Built |
| Real social sign-in providers | Partial: wired for Microsoft, Google, Facebook; none registered or tried |
| Characters, personality, ageing, nature and nurture, parent factor, co-parenting | Built |
| Friends, visits, gestures, privacy, leaderboard, wallet, jobs, shop | Built |
| Continuous AI loop, own actions, memory limit, simulator and benchmark | Built, first version |
| Your own or platform AI, budgets, usage and savings view, Grafana AI dashboard | Built; dashboard not checked in the Grafana screen |
| API keys, roles, reports, suspension, two-person bans, audit log | Built |
| Admin portal on its own address | Built locally |
| Marketing and downloads website, docs | Built; Pages not switched on |
| Docker, hardening, mutual TLS, zero-trust checks | Built |
| Kubernetes chart | Partial: cluster test was failing; fixed in this round, awaiting CI |
| Terraform (AWS, DigitalOcean, GCP) | Partial: never applied; three scanner findings open |
| Telemetry and Grafana | Partial: no tenant or correlation ids throughout; no cost or infrastructure dashboards |
| Load testing and cost projections | Partial: measured on one small machine; no benchmarks in CI, no cost alerts |
| CI quality gates | Partial: failing on coverage, lint, scanner findings and one made-up test key |
| Agent guide and skills | Partial: three skills; none for front end, back end, DevOps, API or game work |
| API definitions | Partial: one OpenAPI document (world bridge); no generated clients |
| Notifications | Open |
| Events, Redis, RabbitMQ, webhooks, Slack, email, social connectors | Open |
| Secrets vault (OpenBao and cloud adapters) | Open |
| PostHog, ClickHouse, Langfuse | Open |
| Dagger, Packer images, self-hosted runner setup beyond GitHub and Gitea | Open |
| Code index (MCP), Git LFS index, agent evals | Open |
| Property, fuzz and chaos tests; .NET unit tests | Open |
| Offline mode, SQLite sync, degraded "life support" mode, canary and blue-green | Open |
| Account deletion and data export | Open; needed before public sign-up |
| Prompt-injection defences, content filtering, AI sandbox | Open; needed before public launch |
| Compute lending, community worlds, donations, advertising | Open; designs only for the first two |
| Economy beyond coins, travel, society rules, media and creator features, video and voice | Open |
| Storage service, senses from outside, harness adapters, workflow engine | Open |

## Things only you can do

- Run `pwsh scripts/repo-settings.ps1`; branch rules are not applied and the default branch is still `main`
- Turn on GitHub Pages (Settings, Pages, source "GitHub Actions"); it publishes from `main`
- Provide a support email or form service and a donation link
- Register sign-in providers, and a domain if you want Cloudflare
- Have a lawyer review the licence page, privacy and terms
- Try it on your Windows PC, with Ollama

## Next, in order

1. Quality gate green: coverage, lint, Terraform findings, the test key.
2. Loop in the app: settings, senses from the game, usage on the profile.
3. Notifications, then Android side-loading with a server address.
4. Account deletion, input defences and moderation before any public server.
