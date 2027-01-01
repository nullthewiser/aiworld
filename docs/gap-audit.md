# Gap audit (December 31, 2026)

| Request | State |
| --- | --- |
| Web, Ionic, Capacitor, Electron, Docker, Terraform, CI/CD | Files in place; see "Not verified" |
| Steam, Xbox build and publish | Added, not verified |
| PlayStation | Docs only |
| 3D world, physics, level editing | Basic |
| Accounts, custody, visiting, points, leaderboard, wallet, jobs, life stages | Backend built and tested; no screens yet |
| Social login | Built into Nakama; provider keys not configured |
| Character designer (animal or person, set or random personality, upbringing on or off) | Built; animals have no custom look beyond colour yet |
| Locality, language, local weather | Built (en, fr, es; translations need native review); weather changes the scene only, not behaviour |
| Real map | Map view added; not tried against live tiles |
| Providers, failover, budgets, model brain | Server-wide config built; tested with a stand-in model only |
| Per-user AI accounts, paid hosted credits, long-term memory | Not built |
| Saved state, database | Nakama with PostgreSQL, local only |
| Moderation, account deletion | Not built |
| SDK, shared brain, compute lending, ads, donations | Not built (Sponsor file is a placeholder) |
| World bridge and Luanti adapter | Built; not yet linked to accounts or AI |
| Hyperfy adapter, OpenIddict sign-in, gateway, telemetry, Dagger, signing | Not built |

## Verified here (Node 22; the project targets Node 24)
Unit and integration tests, browser end to end test, web build, change detection, workflow lint, OpenTofu formatting, clean install and server start as in the Dockerfile.

## Not verified
Docker itself, OpenTofu validate and apply, workflows running on GitHub or Gitea, job images, a real Ollama or hosted model, Xbox, Steam upload, desktop installers on Windows and macOS, Android, iOS, Visual Studio.

## Next, in order
1. Push, run CI and fix failures.
2. Web screens for social sign-in, friends, privacy, family, care and shop on the Nakama backend.
3. Move AI decisions to a worker for the backend; retire the demo server.
4. Moderation and account deletion, before any public sign-up.
5. Deploy Nakama to the clouds with real secrets.
6. Gamepad controls, before an Xbox submission.
