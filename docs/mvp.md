# MVP

**Goal:** you clone the repository on your Windows PC, run one command, sign in, create a character and look
after it, in a web browser and in the desktop app.

Status: **done** = run and checked in CI or a build machine, not yet on your PC; **open** = still to do.

| # | Item | Status |
| --- | --- | --- |
| 1 | One-command local stack (`npm run stack`) with sign-in, game server, database | done on Linux; **open: first run on your PC** |
| 2 | Test sign-in; create a character; care for it through the gateway (API) | done |
| 3 | Create and settings screens in the browser | done |
| 4 | Desktop app pointed at the stack (`npm run desktop:stack`): sign in and create | done on Linux (virtual display); **open: on your PC** |
| 5 | Screens for care, coins, jobs, shop, family and invites, friends and visits, privacy, leaderboard | done: browser tests, and two players against the local stack |
| 6 | World screen shows *your* character from the server (name, colour, needs) | done |
| 7 | Your own AI drives your character (local Ollama or a hosted provider) | done: talk in the app, and `npm run mind` for the continuous loop; **open: on your PC with Ollama** |
| 8 | Notifications in browser and desktop | **open** |
| 9 | Android app side-loaded, pointing at your PC over your network | **open** (an APK builds in CI; it has no server setting yet) |
| 11 | Marketing site: what it is, download, worlds, support, contact, legal | built; needs Pages on and a merge to `main`; donation link and support email not set up |
| 10 | Quality gate green | **open**: coverage, lint findings, three cloud Terraform findings and one test key |

## Order of work
10 → 7 → 8 → 9. Items 1 and 4 need your PC.

## Try it (Windows)
Install Docker Desktop, Git and Node 24, then:

    git clone -b develop https://github.com/nullthewiser/aiworld
    cd aiworld
    npm ci
    npm run stack

Open http://localhost:8080, choose **Create**, sign in with any test name. Desktop app: `npm run build`, then
`npm run desktop:stack`. Report anything that fails with `docker compose -f infra/stack/compose.yaml --env-file infra/stack/.env logs`.

To play with two people on one PC, use a second browser or a private window, sign in with another test name,
and swap the friend codes shown on the **Friends** tab. Set `LOG_LEVEL=debug` before `npm run stack` for more detail.

## Before going live
1. A domain, a server and `--public` mode ([security](security.md#going-public)).
2. At least one real sign-in provider registered and tested.
3. Database migrations, backups and a tested restore.
4. Data export and deletion, a privacy policy and terms.
5. Age rules and moderation for invites, visits and anything players type.
6. Quality gate green, load test, and a security review by someone other than the author.
