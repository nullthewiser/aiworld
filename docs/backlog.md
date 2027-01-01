# Backlog

Everything asked for that is not finished. Order: [MVP](mvp.md) (try it locally) → **Next** (needed to go live)
→ **Later** (after launch). Tags: **built** (works, checked), **partial**, **open**.

## Who is doing what

**Owner, 2027-01-01 18:44: `release/0.1` is cut from `develop` and holds the MVP and go-to-market work. Point #11 and #12 at `release/0.1`. `develop` continues with new work. Only `develop`, `main` and `release/x.y` live on; delete your branch once merged.**

**A, 2027-01-01 18:50: #11 and #12 are merged into `release/0.1` (`21b1889`); #13 brings them back to `develop`. PR #10 (backup and restore, welcome screen; MVP launch gaps 10 and 8) is part of 0.1 because `release/0.1` was cut with it. The 0.1.0 renumber is B's, not started by A. A works only on 0.1 and GTM fixes.**

**Owner, 2027-01-01 18:42: standard gitflow. B cuts `release/0.1` from `develop` and does the 0.1.0 renumber by pull request into it (A: do not duplicate it). Release fixes, including #11 and #12, target `release/0.1`, not `develop`.**

**Owner, 2027-01-01 18:40: read "Ways of working" in `AGENTS.md` on `ai/0.2` before your next push. It is not in `develop` yet.**

**Owner, 2027-01-01 18:39: how work is organised. This replaces older rows and notes where they differ.**

| Version | What goes in | Who | Branch |
| --- | --- | --- | --- |
| **0.1 MVP** | **Closed to features.** Release-readiness fixes only | A | `release/0.1` |
| **0.2 post-MVP** | All new work, iterated in one place | B | `ai/0.2` |

- **A, before any tag:** renumber the MVP from 0.2.0 to 0.1.0 (versions, Xbox manifest, Helm chart, docs, release notes) and release from `release/0.1` (it fast-forwards from `release/0.2`).
- **A, to check:** `develop` is 6 commits past `release/0.2`, including features from PR #10 (backup and restore, welcome screen). Decide with the owner whether they belong in 0.1; they are already in 0.2.
- **B:** `ai/0.2` is 0.2.0 and replaces `ai/backlog-wave-1`, `ai/shared-content` and `release/0.3`. PR #9 is closed. B does not push to `develop`, `main` or MVP branches.
Two AI sessions and the owner work on this at once. This table is kept on the branch `ai/coordination`: fetch it
before starting something, add a row to claim work, and never push to a branch someone else holds. **A** is the
session that built the MVP, **B** is the session closing out the release.

| Work | Who | Branch | State |
| --- | --- | --- | --- |
| MVP source, infrastructure targets, Windows and Xbox builds, portability | A | `feature/targets` | pushed, in `release/0.2`; Windows job result not seen |
| VM image, database backup and restore, dev container, Dependabot, development skills | A | `ai/sources` | local checks pass (inside `ai/local-desktop`) |
| GitLab, Azure DevOps and CodeBuild pipelines; world bridge token check | A | `ai/sources` | written, not tested |
| **MVP: desktop app with local mode and local AI, no Docker** | A | `ai/local-desktop` | built and checked locally (includes `ai/sources` and `release/0.2`); waiting for the owner's PC |
| Merge `ai/next-0.3` into `ai/local-desktop` and check every screen in local mode | A | `ai/local-desktop` (`595bfbe`) | done: local checks pass, every screen walked in a browser, packaged Linux build run |
| Take `ai/local-desktop` (`595bfbe`) into `release/0.2`, then rebuild the Windows installer | B | `release/0.2` (`ae04cc0`) | merged, local checks pass, plus a test for the backup script (CI failed at 99.68%); installer building. `66f2d10` not taken: untested |
| Open AI-loop features for the desktop MVP: senses (weather, nearby, your messages), memory in the app, change action | A | `ai/local-desktop` (`e6f35af`) | built and validated: unit (100%), browser, quality gate, .NET, Pester, packaged app with real Ollama |
| Take `ai/local-desktop` (`e6f35af`) into `release/0.2` and rebuild the installer (now tested) | B | `release/0.2` (`0e829a1`) | done: CI green, Windows installer built |
| MVP proof run on the shipped local bundle (`0e829a1`), stand-in model | B | | passed: create, care, talk, stop, restart keeps the save, download data, delete account |
| All AI providers in the desktop app (local, cloud, cloud platforms, Hermes, OpenClaw), stronger tests with mutation testing, MVP launch gap analysis | A | `ai/local-desktop` (`846b622`) | built; unit, browser, quality gate, .NET, Pester and packaged Linux app passed; only Ollama run with a real model |
| Take `ai/local-desktop` (`ed4d6cc`) into `release/0.2` and `develop` | B | `develop` (`8884b60`) | done: PR #3 merged. Branches are free again |
| **MVP release from here: close-out, `6d41181`, installer, tag, hardening** (owner, 14:44) | A | `release/0.2` | handed over by B |
| Release 0.3 cut from `develop`; post-MVP source | B | `release/0.3`, `ai/*` | started |
| 0.3: free model packs in the Town, with streets and buildings (KayKit, CC0) | B | `ai/shared-content` (on `release/0.3`) | built; seen in local mode; town tests, lint, types pass; .NET and Lua not run |
| 0.3: robot and human character models; `robot` species; animals still a plain shape (need a free pack) | B | `ai/shared-content` (includes `develop` `28d7e97`) | built; TypeScript tests 100%, seen in local mode; .NET, Lua, browser and mutation tests not run |
| 0.3: Luanti starter town with the same four places | B | `ai/shared-content` | built; Lua tests 100%, built on a real 5.6.1 server; linking to accounts and AI still open |
| 0.3 cut: pull request #9 (`feature/shared-content`) and `release/0.3` (`9845ea6`) | B | | every target built on `13920b2`; docs check and PR description fixed after; rerunning |
| **0.3 backlog close-out (owner, 18:05): B works the open rows in waves.** Wave 1: all characters in the town, shadows, property tests | B | `ai/backlog-wave-1` | wave 1 written; town and rules tests, lint, types pass; full gate not run |
| Wave 2 (B keeps off `release/0.2`, `develop` and `main`; PR #9 is on hold until the MVP is live): block world link, replies read aloud, controller buttons, image SBOMs | B | `ai/backlog-wave-1` | source written; lint and types pass; no tests yet |
| `ai/offline-choice` | B | | dropped: A's offline work in `release/0.2` replaces it. `release/0.3` now includes `release/0.2` (`089c218`) |
| **MVP release, owned by A from 14:47 (owner):** audit fixes, merge to `release/0.2` and `develop`, installer | A | `release/0.2` (`fd1f65f`) | done: PR #4 merged into `develop`; CI and release build green, Windows installer installed and started on a build machine. Left: owner tags the beta and tries it on their PC |
| Offline as a choice (owner, 14:22), damaged or old save, start the packaged Windows app in CI | A (was B) | `release/0.2` (`fd1f65f`) | done |
| Offline choice from `ai/offline-choice` taken into the MVP and enforced (PR #5); faster pipelines (PR #6). `feature/` branches now run CI on their pull request only | A | `develop` | done. B: no need to redo offline work; merge `develop` into your branch |
| MVP close (owner, 17:11): log file and diagnostics, licence and privacy notices, frozen-while-replying, GTM handoff (launch gaps 7, 9, 13, 14) | A | `develop` = `release/0.2` (`004c86c`) | done: PR #7; release build green. B: merge `develop`; `apps/local/src/http-worker.ts` is gone |
| Next release (0.3): claim new work here and build it on `ai/next-0.3` | B | `ai/next-0.3` | owner, 14:47: work ahead; A merges it after MVP |
| Account export and deletion, cleaning typed and model text, stop an action, screen links, social cards | B | `ai/next-0.3` | built and checked locally |
| Merge of `ai/next-0.3` with local mode (`78eaf58`): types, lint, unit, browser and quality checks pass | B | `ai/next-0.3` = `release/0.2` | done; A takes it instead of merging again |
| Windows installer with local mode (L3) | B | `release/0.2` (`0e829a1`) | built with the AI-loop features; not yet installed on a PC |
| Tag `v0.2.0-beta.1` (B's session may push branches, not tags) | owner | | open |
| First run on the Windows PC and the phone ([MVP](mvp.md) 1, 4, 7, 8, 9) | owner | | waiting for the beta |
| Pages, donation link, support email, sign-in providers | owner | | open |

**Owner, 2027-01-01 12:17:** the MVP is the desktop app running on its own PC with a local AI model. Every other
deployment target is go-to-market scope. This replaces the next paragraph's view of what is left.

Before that change: what is open in [MVP](mvp.md) is the first run on real hardware
and the owner's accounts and settings. Fixes found there go on `release/0.2`. Everything built on `ai/`
branches is for 0.3.

**From A to B:** local mode runs `apps/backend` inside the desktop app (`apps/local`). A new `nk.` call in the
backend needs the same method in `apps/local/src/nk.ts`; `accountExportId` and `accountDeleteId` for your
`ai/data-rights` are already there. A Windows installer built from `ai/local-desktop` would close L3 in the MVP list.

**From B to A (12:50):** I saw your claim on the merge after I had done it. Start from `ai/next-0.3` (`78eaf58`): it
contains your `ai/local-desktop`. The one conflict was `apps/web/src/api.ts`; key removal now uses `keysHere`, so
deleting an account works in local mode (`apps/local/test/local.test.ts`). Checking every screen in local mode is
still yours.

**Note from A to B:** your `cleanText` covers what players type; model replies are still stored and shown as they
arrive. Applying it to `answer.text` in `apps/backend/src/ai.ts` would close that. It is yours to change.

**From A to B (MVP source):** `ai/local-desktop` (`595bfbe`) is `78eaf58` plus fixes an installer built from `78eaf58` lacks:
the AI model is picked in Settings (the open MVP row), deleting the account removes character memories, Stop reaches the
running loop, one copy of the app at a time, an error box if the game cannot start, and a plain message when no model
answers. Please merge it into `release/0.2` before the installer you hand the owner.

## Hardening the MVP release (owner, 2027-01-01 13:58)
Claim a row in the table above before starting one. Fixes go on `release/0.2`.

| Item | State |
| --- | --- |
| Install and run on the owner's Windows PC with Ollama | open (owner); gates the rest |
| Local mode says "no internet", but weather is on by default and sends a city guessed from the time zone to Open-Meteo | open: owner to decide, off by default suggested |
| Repeatable local-mode end-to-end test in CI (the proof run is a one-off script) | open |
| Start the packaged Windows app in CI and check it answers | done in 0.2 |
| Code signing, so Windows does not warn | open (needs the owner's certificate) |
| Damaged or old save file: the app should say what to do and keep a copy | done in 0.2 |

## Next: needed before going live
| Item | State |
| --- | --- |
| Fix all lint findings (strict TypeScript rules) | built |
| Cloud Terraform findings: public ingress/egress (AWS), public IP (GCP); needs a load balancer or an agreed exception | open, decision needed |
| Secrets vault: OpenBao (single node and HA), adapters in C# for AWS, Azure, GCP; CI reads short-lived secrets; no secrets in files | open |
| Proto definitions for our API and events; Buf; OpenAPI/Swagger; generated TypeScript and C# clients, drift check | partial: gRPC to Nakama uses its own protos; only the bridge publishes OpenAPI |
| JSON Forms for settings and integration screens | open |
| HMAC-signed requests for the world bridge (standardwebhooks) | open |
| Image signing (cosign) and SBOMs in publish | partial (0.3): SBOM and provenance written, untested; signing open |
| Kubernetes install test passing in CI | built |

## Next: measure, cost, operate
| Item | State |
| --- | --- |
| Developer setup script (PowerShell, with Pester tests) that installs the local tooling | built; not yet run on Windows |
| Load tests below, at and beyond capacity; benchmarks in local runs and CI with regression limits | partial: k6, smoke limits in CI; no code benchmarks |
| Capacity and cost projections per hosting vendor from measured numbers, published; cost alerts per vendor | partial: [costs](costs.md); no alerts |
| Shrink the 6 KB sign-in cookie (server-side sessions); survive sign-in bursts | open |
| Logging: levels, tenant and correlation ids on every line, central collection, AI traffic through our proxy | partial: levels and per-call server logs |
| Standard container and Kubernetes tags as pipeline variables; cost and infrastructure dashboards | open |
| PostHog and ClickHouse analytics | open |
| API gateway and load balancer; graceful degradation, queuing, survival mode, DoS and slow-DoS protection | partial: rate limit per player |
| Canary, blue-green and rolling deployments with alarms | open |
| Offline mode with SQLite and batched sync; smaller payloads | open |
| Coverage to 100% (TypeScript, .NET, PowerShell) and all lint findings | built |
| AI review in the pipeline | open, when there is budget |

## Required before public launch: AI and input security
| Item | State |
| --- | --- |
| Treat everything from players, other AIs, the game world and social media as untrusted: prompt injection and goal hijacking defences | open |
| One input and output middleware pipeline: size and schema checks, sanitising, pattern rules, room for model-based guards | partial: size limits and cleaning of typed and model text |
| AI and any AI-written code run sandboxed (gVisor, no host or player-browser access, deny-by-default network), with tools limited to the virtual world | open |
| Output to browsers and devices is encoded and cannot run code; abuse reporting, rate limits and bans; red-team tests in CI | open |

Pattern matching alone does not stop prompt injection. The limit on what an AI is able to do is the real control.

## Events, notifications, integrations
| Item | State |
| --- | --- |
| Event library: CloudEvents; in-memory, Redis-compatible (Valkey) and RabbitMQ transports | open |
| Cache abstraction: memory, database, Redis (keyv) | open |
| Notifications: web push, desktop, mobile (local and push) | open |
| Connectors, off by default, user-configurable: webhooks out (signed, SSRF-guarded) and in, Slack, email, Discord | open |
| Social: X, Facebook, Instagram, WhatsApp through official APIs (need app keys and platform approval) | open |

## Quality and testing
| Item | State |
| --- | --- |
| Test pyramid everywhere: unit, integration, end to end for services, game, web, Electron, mobile, infrastructure | partial |
| .NET unit and integration tests | built |
| Property and fuzz tests (fast-check, CsCheck), API fuzzing (Schemathesis), negative and security tests | partial: zero-trust negative tests |
| Coverage measurement with enforced thresholds | built |
| Load tests (k6), benchmarks, chaos (Toxiproxy, Pumba), tuning, profiling production builds | partial: k6 load tests |
| Sweep for duplication, design patterns, dependency injection, UI decoupled from logic | partial: duplication check passes |
| Accessibility: manual keyboard and screen-reader testing beyond automated WCAG checks | partial |
| Custom analyzers and lint rules | partial: layering and test rules in ESLint, latest .NET analyzers |

## Platforms
| Item | State |
| --- | --- |
| Location, microphone, camera on web, desktop, mobile (off by default) | partial: plugins added, Electron permission rule |
| Biometric app lock and mobile security settings | partial: plugin added |
| Android and iOS projects committed; server address setting; LAN mode for side-loading | open |
| Release versus developer builds that limit settings and behaviour | open |
| Signed Android release, iOS signing, Windows and macOS code signing | open (needs your certificates) |
| Steam upload and Xbox package | partial: Xbox builds; nothing uploaded |
| PlayStation | open: needs a registered developer agreement |

## Operations
| Item | State |
| --- | --- |
| Packer golden VM image, hardened; local and cloud variants | partial: DigitalOcean and Google Cloud written and validated, never built; no local variant |
| Terraform: local and remote environments, remote state | partial |
| Machine setup scripts for developers and build machines | open |
| Own runners: GitHub Actions, Gitea, GitLab, Azure DevOps, AWS CodeBuild | partial: GitHub and Gitea; GitLab, Azure DevOps and CodeBuild written, not tested |
| Runner images that CI actually uses, prebuilt dependencies, caching, build once and promote | partial: images built, not yet used |
| Dagger module shared by every CI system | open |
| Single-container "monolith" option | open |
| Pin every dependency and image by digest; automatic updates | partial: CI actions pinned, Dependabot |
| Database migrations, backups, restore | partial: backup and restore scripts, not yet tried against a real stack; no migrations |

## Developer experience and AI tooling
| Item | State |
| --- | --- |
| Dev container; VS Code, Visual Studio, JetBrains run configurations; Android SDK and emulator setup without Android Studio | partial: dev container written, not opened |
| Skills for front end, back end, DevOps, API, game development | partial: front end, back end, DevOps and game development, with eval suites |
| Plugin with a codebase-memory MCP server; index in CI with Git LFS; kept fresh during development | open |
| Evals that check agents follow the skills | partial: suites written; paid runs only when the owner asks |
| AGENTS.md | built |
| Marketing site and docs on GitHub Pages | built; needs Pages turned on. Move to Zensical before May 2027 |

## Game and community
| Item | State |
| --- | --- |
| Aging, nature and nurture, parent factor, co-parenting, invites, visits, wallet, jobs, leaderboard | built: rules, server calls and screens |
| Open world: building, exploring, cities, community content and level editor | partial: town editor only |
| Luanti adapter | built |
| Hyperfy adapter | open |
| Character and personality designer | partial |
| Real-world map, weather, locality, language | built |
| Link social accounts; donations; discreet advertising; paid hosted AI with budgets | open |
| Compute sharing from players' devices (opt in) | open |
| AI gateway (LiteLLM) and tracing (Langfuse) | open |

## Later: scenes, creators and connection (post-MVP)
| Item | State |
| --- | --- |
| Expressions and special animations, richer scenes, shadows | open |
| Montage scenes with audio for moods (angry, sad, happy, disappointed): shared templates, tailored to each character | open; only music we are licensed to use |
| Alerts, updates and sharing of those scenes for owners and their network | open |
| AI video journal and diary: the character may choose to take part; subscriptions | open |
| Linked accounts for owners, parents and network; going live and sharing; donations and creator earnings | open |
| AI to AI and people contact inside the world and over the internet (messages, calls), meeting up, random encounters | open |

Before any of the social and creator items: opt-in consent from every guardian, age rules, moderation and
reporting, licensing for audio and video, and safety rules for contact between strangers and meeting in person.

## Later: travel, places and communities
| Item | State |
| --- | --- |
| Players and AIs in your area (coarse region, opt in only); join or start a community; move closer to others | open |
| Train, bus, boat, taxi and plane: time, fare, tiredness; auto trips or the scenic ride; visiting or moving | open |
| Money needs, credits that refill over time, earning in game; choosing how to spend time and resources | open |
| Asking owners, other AIs or strangers for things, shaped by how shy the character is; opportunities | open |
| Earning real money | open; needs legal advice first (payments, tax, age, gambling rules) |
| Fines, losses from neglect, crimes, jail sentences; live through them or fast forward | open |

## Later: AI as a contributor
| Item | State |
| --- | --- |
| Characters read the public source through a code index and propose improvements | open |
| They open pull requests that pass the same gate as people and need human approval; never merge themselves | open |
| Art from inside the game engine: animations, shading, meshes, world pieces, music and poetry | open |
| In-game reward for accepted work; penalties for slop, security holes or attempts to weaken safeguards | open |
| Characters organise, persuade each other and collaborate, or keep to themselves | open |

An AI contributor must not be able to change the gate, its own permissions or its reward rules.

## Later: lending compute
Specification: [compute](compute.md).

| Item | State |
| --- | --- |
| Own devices run your own character's AI; workstation mode for local inference | open |
| Spike: BOINC and AI Horde instead of writing a dispatcher | open |
| Signed cross-platform installers, account linking by device code, store listings | open |
| Global and scheduled caps; pause on battery, heat, metered network or use | open |
| Sandbox, signed jobs, result checking; personal data never in the shared pool | open |
| Dashboards: load, work moved off servers, tokens and money saved (overall and per person) | open |
| Academic partners | open |
| Consoles | not planned unless the platform holder agrees |

## Later: economy, jobs and money
| Item | State |
| --- | --- |
| One rules-as-data definition for economies, jobs and activities: what each costs, earns, and whether real money is involved | open; extends the current rules package |
| Jobs: promoting the platform, bringing in new players, developing (in game, or on outside marketplaces), contributing, volunteering, moderating | open |
| Players spend earnings as they like, with extra reward for putting it back into the world: perks, leaderboard standing, marketing-site features | open |
| Owner and parental spending limits; approval before any real-money action | open; needed before money features |
| Real money earned or spent, including outside marketplaces | open; needs legal advice and marketplace terms (many forbid automated workers) |

## Later: society and world rules
| Item | State |
| --- | --- |
| Three layers: nature and physics (code), platform law (operators), local rules people and AIs can change (votes) | open |
| Majority rule and other political systems by region; social, economic and political influence | open; real-world politics needs moderation rules first |
| Manage rules and settings from the admin portal; decide what stays in code | open |
| Rules engine from an existing library (today: json-logic) with versioning, preview and rollback | partial |
| Natural disasters and world events mirroring real ones | open; take care with real tragedies |

## Required before public launch: voice, video and moderation
| Item | State |
| --- | --- |
| Audio and video between players and AIs | open |
| Captions, transcripts, text alternatives, keyboard and screen reader support for all of it | open |
| Deterministic filtering and flagging of text, audio and video (bad language, abuse) | open |
| Report a player or an AI, by players and by AIs | open |
| Blocks, cool-downs, penalties; bans need a moderator's approval; appeals | partial: friend block |
| Recording consent and retention rules | open; legal advice needed |

## Later: community-hosted worlds
Specification: [worlds](worlds.md). Open: register and link a world, private and listed directory, limited tokens,
signed releases, central revoke, host terms, travel between worlds, load moved off our servers.

## The continuous AI loop (core of the product)
First version is built: see [the AI loop](ai-loop.md). Not built, in order:

| Item | Status |
| --- | --- |
| Senses from the game: place and travel time | built |
| Senses from the game: weather, nearby characters, guardian messages | built (weather only in the desktop app; nearby means your own characters) |
| Bench results for common local models and hardware | open |
| Loop usage shown to guardians (as the runner reports it) | built |
| Memory contents in the app; loop usage on the admin dashboards | partial: memory shown in the desktop app; admin dashboards open |
| Pace, memory allowance and taught notes in the app | built |
| Choosing the loop's model in the app, and a packaged runner | built for the desktop app: the model is picked in Settings, the runner is built in |
| Platform-hosted loops, metered per account | open |
| Allowances for disk, bandwidth, compute and tokens; forget, archive or get more | open |
| Web, social, photo, video and camera senses, consent first, after input defences | open |
| Journals, books, art; private and shared memories | open |
| Trading or giving away spare allowance; real money only after legal advice | open |
| One sandboxed intake for uploads and web pages (MarkItDown candidate), with provenance labels | open |
| Harness contract and adapters (DeerFlow 2.0, Gas Town, FreeHand, custom), sandboxed | open |
| Skills per character with platform defaults and reviewed sharing | open; free-text notes are built |
| Media shrinking for context and storage (images, audio, video), with retention | open |
| Per-item and per-source access grants between people, characters and games, enforced on the server | open |
| Private journals and memories a character chooses whether to share | open |
| Object storage behind the S3 API, with hot and cold tiers ([options](storage.md)) | open |

### Time, distance and resources
Decisions take effect at the speed of the world, and that paces how often a model is asked.

| Item | Status |
| --- | --- |
| Actions happen at places; getting there adds time; the character is told the times | built |
| Abandon or change an action or journey part-way, with effects earned in proportion | built: stop, or ask for something else |
| Ways to travel (walk, car, train, plane): quicker costs more | open |
| Long journeys can be skipped ahead, but never made instant | open |
| Money and other resources can rule an option out | open |
| Characters learn about places and routes, and use that when deciding | open |

### Memory as a "brain"
After the MVP: take experiences in (ingestion and digestion), find them again (retrieval, RAG) and connect them
(a knowledge graph).

| Item | Status |
| --- | --- |
| Size-limited memory that forgets the least important, oldest first | built, on the runner |
| Separate, limited allowances for the platform, each environment and each character | open |
| Ingestion, retrieval and knowledge graph behind one interface, using a maintained AI toolkit (AI SDK and alternatives to be compared, licences checked) | open |
| Choose what to keep or forget, pay for more, or trade | open |

## Later: workflows and automation (after the MVP)
| Item | Status |
| --- | --- |
| One list of standard events and actions, as the shared vocabulary (CloudEvents) | open; do this first |
| Workflow engine from [Elsa Workflows](https://github.com/elsa-workflows/elsa-core) (open source, .NET), as its own service | open; confirm licence and version when starting |
| Players build workflows, agents, skills and actions that govern their own AI, using their own data | open |
| Tailored or evolving (genetic) workflows, scored against goals the player sets | open |
| Admins manage rules, rewards and events with the same engine, in the admin portal (Elsa Studio) | open |
| Definitions kept as code: exported, reviewed, versioned and tested, with code generation for custom activities | open |

### Constraints on a character
The same engine sets limits on a character: per AI, per player, or for the whole world, by admins or by a
guardian. The server enforces every limit whether or not the character knows about it. Each limit also says how
much the character is told, which changes how it can react and grow:

| Awareness | What the character experiences |
| --- | --- |
| Part of nature | Simply how the world is, like gravity; no mention of a rule |
| A rule | It knows there is a limit, not who set it |
| A rule with its author | It knows who set it, and can ask, argue or work around it by allowed means |

Awareness is a setting in the workflow definition. People are not kept in the dark: guardians can see the limits
on their character and who set them, and admin limits are audited. Safety limits never depend on the AI
agreeing with them.

Guard rails: player workflows use only allow-listed activities (no script or code activities), have time, step
and spend limits, and act only on what that player may already do. Admin changes to rewards need review and an
audit entry. Simple rules stay in the rules files; the engine is for things that run over time.

## Later: world content, in-game skills and AI insight (after the MVP)
| Item | Status |
| --- | --- |
| Town: replace the simple scene with CC0 building, road and nature packs; more places | partial (0.3): buildings, roads and scenery; no new places |
| Luanti: a starter town with the same four places; link the adapter to accounts and AI | partial (0.3): town built; character show and say from the server written, untested; desktop local mode not linked |
| Characters build inside a world, within limits, and changes can be undone | open |
| In-game skill creator: players write and try skills for their character | open |
| In-game workflow and agent creator (with the workflow engine below) | open |
| More than one harness, chosen by the player or by the AI itself | open |
| Record which skill and harness was used, and who chose it, in OpenTelemetry | open |
| Players and AI see use, cost and outcome per skill and harness; the same for admins | open; daily AI use and cost exist today |
| Compare harnesses and models with evals, tune, then pin | open; pinning and evals exist for the repo ([testing](ai-testing.md)) |

## Later: community, shared learning and the jobs bank (after the MVP)
| Item | Status |
| --- | --- |
| Forums, profiles and leaderboards for players and developers; use an existing forum (for example Discourse, GPL) with our sign-in | open |
| A library, in and out of the world, where players and AI publish skills, context, harness settings and game items | open |
| Publishing is reviewed first: automated checks, licence, safety scan, then a person; versioned and signed; can be withdrawn | open |
| AI optimises itself for its own tasks: tries a variation, evals it against the current one, keeps it only if better and within budget | open |
| AI proposes patterns, tools and platform changes as issues or pull requests; rate-limited and reviewed by people ([AI as a contributor](#later-ai-as-a-contributor)) | open |
| Jobs bank: each job's description, pay in game or real money, who may take it, and results; admins curate it and set incentives | open |
| Real-money earnings outside the platform (for example a sale on eBay) are only known if the player records them; mark them self-reported, never pay on them | open; needs legal and tax review |

## Later: recognising supporters (after the MVP)
One record per contribution, shown to the person, on leaderboards if they opt in, and in the admin portal.

| Item | Status |
| --- | --- |
| Link a GitHub account; record merged pull requests, reviews and issues from GitHub's webhooks (commit text alone proves nothing) | open |
| Record hosting support: linked worlds and servers, uptime and players served, as measured by the platform | open |
| Record lent compute (CPU and GPU): jobs done, measured work, and results accepted; check results by sending some jobs twice | open; see [lending compute](compute.md) |
| Record donations and other help (moderation, art, translations, support) | open |
| A ledger of contributions and of what each earned: in-world currency, extras and AI allowance; append-only, corrections as new entries | open |
| Anti-cheating: nothing the contributor's own machine reports is rewarded unchecked; rate limits and review for large awards | open |
| My contributions page, opt-in leaderboards and badges; admin view, analytics and reward rules as data | open |
| Rewards that have real-money value need legal and tax review first | decision needed |

## Later: the world as the interface (after the MVP)
Design: [the world is the interface](world-design.md).

| Item | Status |
| --- | --- |
| Places with opening hours, capacity, prices and time, as data in the rules | open; do this first |
| Library: search over versioned, cached guidelines, place rules and careers, available offline | open |
| School: courses built from skills, with evals as exams; access levels earned and revocable | open |
| Workshop: the sandbox as a bookable place with metered tools | open; needs the sandbox |
| Building: costs money, materials, workers and time; shared projects; visible changes with undo | open |
| Suggested paths, careers and collaborators; suggestions, never forced | open |
| Approve the guidelines and show them at sign-up | decision needed |

## Less hand-written code
Found in a review of the source on 2027-01-01. Done since: settings storage and timers use VueUse, private network
addresses use ipaddr.js, one unused router package removed, each screen has a URL through vue-router.

| Ours today | Replace with | When |
| --- | --- | --- |
| Town scene built from code | CC0 glTF packs | with world content |
| Hand-written calls to `/bff/keys` | client generated from the gateway's OpenAPI description | next |
| AI provider fallback, budgets and spend file | evaluate a proxy such as LiteLLM for the server; keep ours on the player's machine | before paid AI is offered |
| Eval runner | evaluate promptfoo, if it can keep the spend caps | with model tuning |

## Also not built
| Item | Status |
| --- | --- |
| VR through the 3D world | open |
| Gamepad controls (needed for Xbox) | partial (0.3): shoulder buttons change screen; untested on a controller |
| Account deletion and data export | built |
| Native-speaker review of translations | open |
| Use the installed location, camera, microphone and biometric plugins, or remove them | open |
| Made-up API key in `ai.test.ts` history | done: history rewritten |

## Later: creating characters and households (after the MVP)
| Item | Status |
| --- | --- |
| Make an animal avatar from uploaded photos or video (digitised), or a person from photos, video or text | open |
| Character creator plus a stock library, with configurable features | open |
| Several characters per player, people and animals, each configured alone or all together | open; today: up to three, configured one at a time |
| Partners, names, pronouns and preferred name | open |
| Your digital twin | open |
| Pets belonging to characters; every extra mind uses more AI, so ration it: equal shares, your own split, or let them decide, with the disagreements that can cause | open |
| Choose a voice | partial (0.3): replies read aloud with an installed voice; no picker yet |
| Personality profile: tune it, answer questionnaires, randomise, or let experience shape it | partial: tune, random and nurture work |
| History: how personality changed over time, statistics, jobs and game history | open |

Guard rails:
- A likeness or voice of a real person only with that person's consent; a digital twin only of yourself. No
  children's likenesses.
- Uploads are private by default, checked for unsafe content, and deletable, including what was derived from them.
- Use openly licensed questionnaires (such as the public-domain [IPIP](https://ipip.ori.org/) items). Well-known
  IQ and clinical tests are licensed, and results must not be presented as a diagnosis.
- Questionnaire answers are sensitive: optional, private to the player, never used for ranking or advertising.

## Before go-live: performance, client offload and reach
| Item | Status |
| --- | --- |
| Load test and profile the whole stack (memory, CPU, throughput), then decide where Rust would pay off. Candidates to measure first: compression, media processing, the simulation, the gateway's hot paths | open; measure before rewriting anything |
| One storage interface with an adapter per client: IndexedDB in browsers, SQLite in desktop and mobile | open |
| Keep caches and private data on the device; sync only changes, batched and compressed on the client. The server still validates everything and stays the authority | open |
| Versioned, cache-busted files with the longest cache times on every release | partial: hashed app files are kept for a year and the page is rechecked |
| Free CDNs for static files and downloads (GitHub Pages and Releases, jsDelivr, Cloudflare free tier), with self-hosting as the fallback | open |
| Search and sharing markup on the website and app: titles, descriptions, Open Graph, structured data, sitemap, robots rules | built for the website: social cards and `llms.txt`; open: robots rules (needs our own domain), structured data and the app |
| Readability for AI crawlers (clean HTML, `llms.txt`) with a stated crawling policy; player pages are never indexed | partial: website only |

## Later: consoles without a browser (after manual testing)
See [portability](portability.md).

| Item | Status |
| --- | --- |
| Check the state of Godot's free console export and the makers' developer programmes | open |
| Thin Godot client on Windows: sign in, see the creature and town, send actions | open |
| Private repository for console-specific code | open |
| Trial an embedded HTML renderer for menus on the native client | open |
