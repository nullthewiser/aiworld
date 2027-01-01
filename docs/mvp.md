# MVP

**MVP (owner, 2027-01-01): the desktop app running on your own computer with a local AI model** ([local mode](local-mode.md)).
Every other deployment target is go-to-market scope. The list below records what exists for all of them.

| # | Local mode | Status |
| --- | --- | --- |
| L1 | Desktop app runs the game itself: no Docker or account; saves on your computer | done and checked on Linux (packaged app, virtual display); **open: on your PC** |
| L2 | Talk to your character with Ollama; it acts on its own while the app is open | done and checked on Linux with Ollama (`llama3.2:1b`); **open: with Ollama on your PC** |
| L3 | Windows installer (AIWorld) with local mode and every AI provider inside | built by the release pipeline; **open: installed and run on your PC** |

### Audit, 2027-01-01
Every screen of local mode was opened with no AI running. Fixed:

| Found | Now |
| --- | --- |
| First launch showed a demo animal that was not yours, with no word on how to get an AI | a welcome that says how to start, with the Ollama command when nothing answers |
| Friends, privacy and family showed controls that cannot work with one player | Friends says it needs a world server; privacy and family are hidden |
| **Download my data** left out what characters remember | memories are in the copy |

Still open, not blocking the MVP: see [launch gaps](launch-gaps.md). Not provable here: anything on Windows (L1 to L3).

**Before that change, the goal was:** you clone the repository on your Windows PC, run one command, sign in, create a character and look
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
| 7 | Your own AI drives your character (local Ollama or a hosted provider), paced from the app, aware of the town | done with a stand-in model: talk in the app, and `npm run mind`; **open: with Ollama on your PC** |
| 8 | Notifications in browser and desktop: invitations, friend requests, a character in need | done while the app is open (turn on in Settings); push when closed is post-MVP; **open: on your PC** |
| 9 | Android app side-loaded, pointing at your PC over your network | built: a server setting in the apps and `npm run stack -- --lan`; **open: on your phone** |
| 11 | Marketing site: what it is, download, worlds, support, contact, legal | built; needs Pages on and a merge to `main`; donation link and support email not set up |
| 10 | Quality gate green | done: the AWS and Google targets now sit behind load balancers, and the scanner passes with nothing suppressed |

## What is left
- **Your PC:** first run of items 1, 4, 7 and 8.
- **Your phone:** item 9, below.

## Try the beta (Windows)
The [releases page](https://github.com/nullthewiser/aiworld/releases) has the desktop installer and the Android
package for each beta. They need a server: run the stack from the same version on your PC, then choose
**Settings**, **World server** in the app and enter its address. Use the steps below with the beta's tag in
place of `develop`, for example `git clone -b v0.2.0-beta.1 ...`. Nothing is code signed yet, so Windows warns you.

## Try it from source (Windows)
Install Docker Desktop, Git and Node 24, then:

    git clone -b develop https://github.com/nullthewiser/aiworld
    cd aiworld
    npm ci
    npm run stack

Open http://localhost:8080, choose **Create**, sign in with any test name. Desktop app: `npm run build`, then
`npm run desktop:stack`. Report anything that fails with `docker compose -f infra/stack/compose.yaml --env-file infra/stack/.env logs`.

To play with two people on one PC, use a second browser or a private window, sign in with another test name,
and swap the friend codes shown on the **Friends** tab. Set `LOG_LEVEL=debug` before `npm run stack` for more detail.

## Play from your phone or another computer

    npm run stack -- --lan

It prints an address such as `http://192.168.1.20:8080` (pass `--lan=<address>` if it picks the wrong network
card). Open it in the phone's browser, or in the app choose **Settings**, **World server**, type the address and
**Connect**. Allow Docker through Windows Firewall when asked. While this is on, anyone on your network can reach
the test sign-in, so use it at home only; run `npm run stack` again to close it.

## Before going live
1. A domain, a server and `--public` mode ([security](security.md#going-public)).
2. At least one real sign-in provider registered and tested.
3. Database migrations, backups and a tested restore.
4. Data export and deletion, a privacy policy and terms.
5. Age rules and moderation for invites, visits and anything players type.
6. Quality gate green, load test, and a security review by someone other than the author.
