# Backlog

Everything asked for that is not finished. Order: [MVP](mvp.md) (try it locally) → **Next** (needed to go live)
→ **Later** (after launch). Tags: **built** (works, checked), **partial**, **open**.

## 0.2 status

Version 0.2, branch `ai/0.2`. Bulk source first; refactoring and validation last. Things only a person can do have
step-by-step guides in [setup](setup/index.md).

<!-- progress -->
**43% complete.** Done counts 1, partial one half. Source written is not the same as validated.

| Area | Done | Partial | Open | Complete |
| --- | --- | --- | --- | --- |
| Next: needed before going live | 3 | 3 | 2 | 56% |
| Next: measure, cost, operate | 2 | 4 | 6 | 33% |
| Required before public launch: AI and input security | 0 | 3 | 1 | 38% |
| Events, notifications, integrations | 0 | 2 | 3 | 20% |
| Quality and testing | 4 | 6 | 0 | 70% |
| Platforms | 0 | 3 | 4 | 21% |
| Operations | 1 | 6 | 2 | 44% |
| Developer experience and AI tooling | 2 | 3 | 1 | 58% |
| Game and community | 3 | 3 | 3 | 50% |
| 0.2: evolution, personality and creature collecting | 9 | 2 | 1 | 83% |
| Integrations, community building and AI as a service | 2 | 2 | 4 | 38% |
| Community making things | 4 | 1 | 2 | 64% |
| Magic and abilities | 2 | 0 | 3 | 40% |
| Ready-made art and animation | 2 | 0 | 2 | 50% |
| Work and trade | 7 | 3 | 1 | 77% |
| Later: scenes, creators and connection | 0 | 3 | 3 | 25% |
| Later: travel, places and communities | 1 | 3 | 2 | 42% |
| Later: AI as a contributor | 0 | 0 | 5 | 0% |
| Later: lending compute | 0 | 1 | 7 | 6% |
| Later: economy, jobs and money | 0 | 3 | 2 | 30% |
| Later: society and world rules | 0 | 4 | 1 | 40% |
| Required before public launch: voice, video and moderation | 1 | 4 | 1 | 50% |
| The continuous AI loop | 12 | 3 | 14 | 47% |
| Later: workflows and automation | 0 | 2 | 4 | 17% |
| Later: world content, in-game skills and AI insight | 1 | 3 | 5 | 28% |
| Later: community, shared learning and the jobs bank | 1 | 3 | 3 | 36% |
| Later: recognising supporters | 1 | 6 | 1 | 50% |
| Later: the world as the interface | 0 | 4 | 3 | 29% |
| Also not built | 2 | 2 | 2 | 50% |
| Later: creating characters and households | 3 | 1 | 5 | 39% |
| Before go-live: performance, client offload and reach | 1 | 2 | 4 | 29% |
| Later: consoles without a browser | 0 | 0 | 4 | 0% |
| Whole backlog | 64 | 85 | 101 | 43% |
<!-- /progress -->

## Who is doing what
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
| Take `ai/local-desktop` (`ed4d6cc`) into `release/0.2` and `develop`, then rebuild the installer | B | `release/0.2` | owner approved 14:21 ("merge all branches"); B is doing it now. **Please do not push `release/0.2`, `feature/next-0.3` or `develop` until this row says done** |
| Offline as a choice: free online services stay on, presets from the device, list what stops working offline (owner, 14:22) | B | | after the merge |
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
| Local mode says "no internet", but weather is on by default and sends a city guessed from the time zone to Open-Meteo | done: **Work offline** in Settings; weather stays on by default |
| Repeatable local-mode end-to-end test in CI (the proof run is a one-off script) | done: `apps/web/e2e/local.spec.ts` |
| Start the packaged Windows app in CI and check it answers | done: the release build installs it and runs `--smoke` |
| Code signing, so Windows does not warn | open (needs the owner's certificate) |
| Damaged or old save file: the app should say what to do and keep a copy | done: kept aside with a message; saves carry a format version |

## Next: needed before going live
| Item | State |
| --- | --- |
| Fix all lint findings (strict TypeScript rules) | built |
| Cloud Terraform findings: public ingress/egress (AWS), public IP (GCP); needs a load balancer or an agreed exception | open, decision needed |
| Secrets vault: OpenBao (single node and HA), adapters in C# for AWS, Azure, GCP; CI reads short-lived secrets; no secrets in files | partial: trial container only (`compose.extras.yaml`), not run |
| Proto definitions for our API and events; Buf; OpenAPI/Swagger; generated TypeScript and C# clients, drift check | partial: gRPC to Nakama uses its own protos; only the bridge publishes OpenAPI |
| JSON Forms for settings and integration screens | open |
| HMAC-signed requests for the world bridge (standardwebhooks) | partial: the bridge accepts signed requests on `ai/0.2`; adapters still send the token |
| Image signing (cosign) and SBOMs in publish | built on `ai/0.2`, not yet run by the pipeline |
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
| Treat everything from players, other AIs, the game world and social media as untrusted: prompt injection and goal hijacking defences | partial: words to a character are screened and abuse refused; goal hijacking by other AIs and social media open |
| One input and output middleware pipeline: size and schema checks, sanitising, pattern rules, room for model-based guards | partial: one screen for size, injection, contact details and abuse in, clean-up out; schema checks and model guards open |
| AI and any AI-written code run sandboxed (gVisor, no host or player-browser access, deny-by-default network), with tools limited to the virtual world | open |
| Output to browsers and devices is encoded and cannot run code; abuse reporting, rate limits and bans; red-team tests in CI | partial: replies are plain text without links; known attacks have tests |

Pattern matching alone does not stop prompt injection. The limit on what an AI is able to do is the real control.

## Events, notifications, integrations
| Item | State |
| --- | --- |
| Event library: CloudEvents; in-memory, Redis-compatible (Valkey) and RabbitMQ transports | open |
| Cache abstraction: memory, database, Redis (keyv) | open |
| Notifications: web push, desktop, mobile (local and push) | partial: device notifications while the game is open; push when closed is open |
| Connectors, off by default, user-configurable: webhooks out (signed, SSRF-guarded) and in, Slack, email, Discord | partial: player’s Discord or Slack, and signed events to the server owner, on `ai/0.2`; incoming and other services open |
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
| Tests that fail when the code is wrong: mutation testing, assertion lint, `testing` skill | done for TypeScript rules (about 91% caught, floor 90); screens, .NET, Pester and live-server tests open |
| Every local, cloud, cloud-platform and agent AI provider in the desktop app | built; only Ollama run for real ([providers](providers.md)) |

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
| Machine setup scripts for developers and build machines | built: `scripts/setup.ps1` |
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
| Open world: building, exploring, cities, community content and level editor | partial: town editor and shared building; exploring and cities open |
| Luanti adapter | built |
| Hyperfy adapter | open |
| Character and personality designer | partial |
| Real-world map, weather, locality, language | built |
| Link social accounts; donations; discreet advertising; paid hosted AI with budgets | open |
| Compute sharing from players' devices (opt in) | open |
| AI gateway (LiteLLM) and tracing (Langfuse) | partial: trial LiteLLM container, not run; tracing open |

## 0.2: evolution, personality and creature collecting (owner, 2027-01-01)

Built in large passes on `ai/0.2`. Reuse open-source parts first. Borrow ideas from creature-collecting games, never
their names, characters or art.

| Item | Reuse | State |
| --- | --- | --- |
| Personality engine: manner and leanings from nature and nurture, used when a character talks | own rules, as data | built on `ai/0.2` ([details](growth.md)) |
| Personality drives what a character does by itself, with and without an AI model | `mistreevous` (MIT) behaviour trees | built on `ai/0.2` ([details](growth.md)) |
| Personality history: how a character has changed | | built on `ai/0.2` ([details](growth.md)) |
| Characters evolve new forms from upbringing and where they spend time | | built on `ai/0.2` ([details](growth.md)) |
| The environment evolves: seasons, and places that run low, regrow and develop with use | `simplex-noise`, `pure-rand` (MIT) | partial: seasons, places that run low and regrow, and characters getting better at places they use; places visibly changing is open |
| Characters find their own way around places | `recast-navigation` (MIT) | built on `ai/0.2` ([details](growth.md)) |
| Wild creatures to meet, befriend and bring home | own rules | partial: in the game and town; not in Luanti |
| Companions with work skills who help at places | | built on `ai/0.2` ([details](growth.md)) |
| Breeding: young inherit traits and looks | | built on `ai/0.2` ([details](growth.md)) |
| Diary of life events, in CloudEvents shape | own rules | built on `ai/0.2`; not yet sent anywhere |
| Picture this moment: description for any generator | | built on `ai/0.2` ([world models](world-models.md)) |
| Optional world model view (Genie 4, Matrix-Game) | [world models](world-models.md) | open: needs price and terms; try Matrix-Game on a strong PC |

## Integrations, community building and AI as a service (owner, 2027-01-01)

| Item | State |
| --- | --- |
| Catalogue of integrations: what each costs whom and whether it works | built on `ai/0.2`: in Settings and on the website |
| Town files: build, share and load | built on `ai/0.2`; no browser test yet |
| Shared gallery of towns and models, with review and licence checks | partial: ready-made towns in the game; more arrive by pull request |
| One setup screen as the entry point: pick how your character talks and which world you use | open |
| World generators as opt-in add-ons with your own key (Genie 4) or your own hardware (Matrix-Game) | open; [notes](world-models.md) |
| AI as a service: cheaper included AI by routing to small models, caching and shared capacity | partial: routing, caching and per-player limits exist; no hosted service |
| Paying for add-ons or hosted AI | open; needs legal advice, provider terms on reselling, tax and a payment provider |
| Revenue or credit for people who build worlds | open; needs the above |

## Community making things (owner, 2027-01-01)

| Item | Reuse | State |
| --- | --- | --- |
| Towns from the Tiled map editor, both ways | [Tiled](https://www.mapeditor.org/) | built on `ai/0.2` ([how](modding.md)) |
| Model and texture packs with licence and file checks; starter pack | `gltf-validator` | built on `ai/0.2` |
| Calls other block world mods can use | Luanti | built on `ai/0.2`; Lua tests not run |
| Starter code for other games and engines | bridge contract, Godot | partial: Python run, Godot only parsed; no Unity or Unreal sample |
| Guide for makers and an issue form for sending art | | built on `ai/0.2` |
| Publish the block world mod on ContentDB | ContentDB | open: needs the owner to choose an open licence for the mod |
| Character models from packs | Blockbench, Blender | open |

## Magic and abilities (owner, 2027-01-01)

Pick a class of abilities, or live a normal life. Our own names, art and effects. Reuse open material, do not copy
another game's classes, spells or art.

| Item | Reuse | State |
| --- | --- | --- |
| Paths (or normal), abilities with cost, rest and ranks, as rules data | own rules | built on `ai/0.2` |
| More paths, abilities that affect others or the world, skill trees | [D&D SRD 5.2](https://www.dndbeyond.com/srd) (CC BY 4.0, needs attribution) as a design reference | open |
| Spell and ability effects you can see | `three.quarks` or similar particle library; check licence | built on `ai/0.2`: a sparkle in town, off when the device asks for less motion |
| Abilities in the block world and other engines | Luanti mana mods; [godot-gameplay-abilities](https://godotengine.org/asset-library/asset/3847) for Godot; check licences | open |
| Makers add their own paths in packs | | open |

## Ready-made art and animation (owner, 2027-01-01)

| Item | Reuse | State |
| --- | --- | --- |
| Kenney buildings, nature and play pieces as packs; a town made from them | [Kenney](https://github.com/KenneyNL) (CC0) | built on `ai/0.2` |
| Moods shown with Quaternius animations (dance, sit, shake head) | RobotExpressive (CC0) | built on `ai/0.2` for robots |
| Humans and animals with Quaternius animations | [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) and animal packs (CC0) | open: a person downloads them ([guide](setup/art.md)) |
| Character models chosen from packs, including Kenney's animated character | | open |

## Work and trade (owner, 2027-01-01)

Freelance work as a feature of the platform, in the way Upwork works, for people and their AI.

| Item | State |
| --- | --- |
| Post jobs paying in-game coins and goods, real money or something offered in words | built on `ai/0.2`; coins and goods held until accepted |
| Proposals, hiring, a message thread on each job, handing in and accepting | built on `ai/0.2` |
| Work profiles and star reviews | built on `ai/0.2` |
| Categories and search | built on `ai/0.2` |
| API keys limited to the permissions the owner ticks | built on `ai/0.2` |
| Disputes settled by staff | partial: staff give to the worker or return to the poster; no staff queue screen or appeals |
| AI proposes and does jobs by itself, only with a key its owner gave that permission | built on `ai/0.2` (`node scripts/mind.mjs work`) |
| Trading coins and goods between players and their AI | built on `ai/0.2` |
| Real money, straight from poster to worker | partial: written for Stripe, off until set up, not run against Stripe ([guide](setup/paid-jobs.md)) |
| Milestones and hourly contracts; attachments; notifications of proposals and messages | partial: milestones for coin jobs and a device alert when jobs wait on you; money milestones, hourly work and attachments open |
| Age limit, terms and legal review before real money | open: a person must do this |

## Later: scenes, creators and connection (post-MVP)
| Item | State |
| --- | --- |
| Expressions and special animations, richer scenes, shadows | partial: robots act out moods and the town casts shadows; faces open |
| Montage scenes with audio for moods (angry, sad, happy, disappointed): shared templates, tailored to each character | open; only music we are licensed to use |
| Alerts, updates and sharing of those scenes for owners and their network | open |
| AI video journal and diary: the character may choose to take part; subscriptions | open |
| Linked accounts for owners, parents and network; going live and sharing; donations and creator earnings | partial: linking between players with roles; live sharing and donations open |
| AI to AI and people contact inside the world and over the internet (messages, calls), meeting up, random encounters | partial: screened messages between players; calls and encounters open |

Before any of the social and creator items: opt-in consent from every guardian, age rules, moderation and
reporting, licensing for audio and video, and safety rules for contact between strangers and meeting in person.

## Later: travel, places and communities
| Item | State |
| --- | --- |
| Players and AIs in your area (coarse region, opt in only); join or start a community; move closer to others | partial: communities with an optional rough area; moving closer open |
| Train, bus, boat, taxi and plane: time, fare, tiredness; auto trips or the scenic ride; visiting or moving | partial: ways and fares on `ai/0.2`; scenic rides and moving away open |
| Money needs, credits that refill over time, earning in game; choosing how to spend time and resources | built on `ai/0.2`: pocket money, jobs, spending limit |
| Asking owners, other AIs or strangers for things, shaped by how shy the character is; opportunities | partial: characters ask their guardian, shy ones only hint; asking others open |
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
| Sandbox, signed jobs, result checking; personal data never in the shared pool | partial: result checking by agreement; sandbox and signing open |
| Dashboards: load, work moved off servers, tokens and money saved (overall and per person) | open |
| Academic partners | open |
| Consoles | not planned unless the platform holder agrees |

## Later: economy, jobs and money
| Item | State |
| --- | --- |
| One rules-as-data definition for economies, jobs and activities: what each costs, earns, and whether real money is involved | partial: costs and pay are data, marked as not real money; not yet one definition |
| Jobs: promoting the platform, bringing in new players, developing (in game, or on outside marketplaces), contributing, volunteering, moderating | partial: kinds of work in the jobs bank |
| Players spend earnings as they like, with extra reward for putting it back into the world: perks, leaderboard standing, marketing-site features | open |
| Owner and parental spending limits; approval before any real-money action | partial: daily coin limit on `ai/0.2`; approval for real money open |
| Real money earned or spent, including outside marketplaces | open; needs legal advice and marketplace terms (many forbid automated workers) |

## Later: society and world rules
| Item | State |
| --- | --- |
| Three layers: nature and physics (code), platform law (operators), local rules people and AIs can change (votes) | partial: local rules by vote; not yet enforced by the game |
| Majority rule and other political systems by region; social, economic and political influence | partial: local rules pass by vote; other systems open |
| Manage rules and settings from the admin portal; decide what stays in code | open |
| Rules engine from an existing library (today: json-logic) with versioning, preview and rollback | partial |
| Natural disasters and world events mirroring real ones | partial: invented festivals through the year |

## Required before public launch: voice, video and moderation
| Item | State |
| --- | --- |
| Audio and video between players and AIs | open |
| Captions, transcripts, text alternatives, keyboard and screen reader support for all of it | partial: the town is also described in words and read out on change; audio and video captions open |
| Deterministic filtering and flagging of text, audio and video (bad language, abuse) | partial: text only; audio and video open |
| Report a player or an AI, by players and by AIs | partial: players can report people and messages; AIs cannot report |
| Blocks, cool-downs, penalties; bans need a moderator's approval; appeals | built on `ai/0.2` (Community screen): sanctions, second moderator for bans, appeals, friend block |
| Recording consent and retention rules | partial: consent can be given and withdrawn; retention rules need legal advice |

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
| Journals, books, art; private and shared memories | partial: journal; books and art open |
| Trading or giving away spare allowance; real money only after legal advice | open |
| One sandboxed intake for uploads and web pages (MarkItDown candidate), with provenance labels | open |
| Harness contract and adapters (DeerFlow 2.0, Gas Town, FreeHand, custom), sandboxed | open |
| Skills per character with platform defaults and reviewed sharing | open; free-text notes are built |
| Media shrinking for context and storage (images, audio, video), with retention | open |
| Per-item and per-source access grants between people, characters and games, enforced on the server | open |
| Private journals and memories a character chooses whether to share | built on `ai/0.2` (Community screen): a journal, private or shared |
| Object storage behind the S3 API, with hot and cold tiers ([options](storage.md)) | open |

### Time, distance and resources
Decisions take effect at the speed of the world, and that paces how often a model is asked.

| Item | Status |
| --- | --- |
| Actions happen at places; getting there adds time; the character is told the times | built |
| Abandon or change an action or journey part-way, with effects earned in proportion | built: stop, or ask for something else |
| Ways to travel (walk, car, train, plane): quicker costs more | built on `ai/0.2`: walk, run, bus, taxi, train, boat, plane |
| Long journeys can be skipped ahead, but never made instant | built on `ai/0.2`: pay to halve what is left |
| Money and other resources can rule an option out | built on `ai/0.2` |
| Characters learn about places and routes, and use that when deciding | open |

### Memory as a "brain"
After the MVP: take experiences in (ingestion and digestion), find them again (retrieval, RAG) and connect them
(a knowledge graph).

| Item | Status |
| --- | --- |
| Size-limited memory that forgets the least important, oldest first | built, on the runner |
| Separate, limited allowances for the platform, each environment and each character | open |
| Ingestion, retrieval and knowledge graph behind one interface, using a maintained AI toolkit (AI SDK and alternatives to be compared, licences checked) | partial: older related memories are recalled (MiniSearch); no knowledge graph |
| Choose what to keep or forget, pay for more, or trade | open |

## Later: workflows and automation (after the MVP)
| Item | Status |
| --- | --- |
| One list of standard events and actions, as the shared vocabulary (CloudEvents) | partial: character events are CloudEvents; actions not listed yet |
| Workflow engine from [Elsa Workflows](https://github.com/elsa-workflows/elsa-core) (open source, .NET), as its own service | open; confirm licence and version when starting |
| Players build workflows, agents, skills and actions that govern their own AI, using their own data | partial: routines (when a need is low, do this) and limits, now followed by the AI loop; shared through the library |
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
| Town: replace the simple scene with CC0 building, road and nature packs; more places | built on `ai/0.2`: KayKit CC0 buildings and roads; more places open |
| Luanti: a starter town with the same four places; link the adapter to accounts and AI | partial: town built on `ai/0.2`; linking to accounts and AI: positions and speech only |
| Characters build inside a world, within limits, and changes can be undone | partial: players build shared projects with undo; characters do not yet |
| In-game skill creator: players write and try skills for their character | partial: write notes, share skills, and teach an approved one from the library; trying one out is open |
| In-game workflow and agent creator (with the workflow engine below) | open |
| More than one harness, chosen by the player or by the AI itself | open |
| Record which skill and harness was used, and who chose it, in OpenTelemetry | open |
| Players and AI see use, cost and outcome per skill and harness; the same for admins | open; daily AI use and cost exist today |
| Compare harnesses and models with evals, tune, then pin | open; pinning and evals exist for the repo ([testing](ai-testing.md)) |

## Later: community, shared learning and the jobs bank (after the MVP)
| Item | Status |
| --- | --- |
| Forums, profiles and leaderboards for players and developers; use an existing forum (for example Discourse, GPL) with our sign-in | open |
| A library, in and out of the world, where players and AI publish skills, context, harness settings and game items | built on `ai/0.2` (Community screen): skills, routines, towns, items and AI settings |
| Publishing is reviewed first: automated checks, licence, safety scan, then a person; versioned and signed; can be withdrawn | partial: screening and a person approve; signing and versions open |
| AI optimises itself for its own tasks: tries a variation, evals it against the current one, keeps it only if better and within budget | open |
| AI proposes patterns, tools and platform changes as issues or pull requests; rate-limited and reviewed by people ([AI as a contributor](#later-ai-as-a-contributor)) | partial: ideas can be shared in the library; no AI proposer yet |
| Jobs bank: each job's description, pay in game or real money, who may take it, and results; admins curate it and set incentives | partial: jobs with in-game pay recorded, claimed and approved; real money none |
| Real-money earnings outside the platform (for example a sale on eBay) are only known if the player records them; mark them self-reported, never pay on them | open; needs legal and tax review |

## Later: recognising supporters (after the MVP)
One record per contribution, shown to the person, on leaderboards if they opt in, and in the admin portal.

| Item | Status |
| --- | --- |
| Link a GitHub account; record merged pull requests, reviews and issues from GitHub's webhooks (commit text alone proves nothing) | open |
| Record hosting support: linked worlds and servers, uptime and players served, as measured by the platform | partial: hosts can record it; not yet measured |
| Record lent compute (CPU and GPU): jobs done, measured work, and results accepted; check results by sending some jobs twice | partial: shared tasks accepted when two people agree; not yet credited |
| Record donations and other help (moderation, art, translations, support) | built on `ai/0.2` (Community screen) |
| A ledger of contributions and of what each earned: in-world currency, extras and AI allowance; append-only, corrections as new entries | partial: append-only records with staff checks; what each earns is not yet paid out |
| Anti-cheating: nothing the contributor's own machine reports is rewarded unchecked; rate limits and review for large awards | partial: self-reported entries count only after staff verify; daily limits |
| My contributions page, opt-in leaderboards and badges; admin view, analytics and reward rules as data | partial: own entries, opt-in leaderboard and badges; admin view and reward rules open |
| Rewards that have real-money value need legal and tax review first | partial: guide in setup; needs legal advice |

## Later: the world as the interface (after the MVP)
Design: [the world is the interface](world-design.md).

| Item | Status |
| --- | --- |
| Places with opening hours, capacity, prices and time, as data in the rules | partial: school, workshop and library with hours and fees on `ai/0.2`; capacity and travel time to them open |
| Library: search over versioned, cached guidelines, place rules and careers, available offline | open |
| School: courses built from skills, with evals as exams; access levels earned and revocable | partial: courses with certificates from lessons; timed exams and revoking open |
| Workshop: the sandbox as a bookable place with metered tools | open; needs the sandbox |
| Building: costs money, materials, workers and time; shared projects; visible changes with undo | partial: shared projects that appear in town, with undo; costs, materials and time open |
| Suggested paths, careers and collaborators; suggestions, never forced | partial: the nearest course is suggested; careers and collaborators open |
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
| VR through the 3D world | partial: Enter VR button on headsets; not tried on one, no hand controls |
| Gamepad controls (needed for Xbox) | partial: shoulder buttons change screens and the right stick turns the town |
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
| Partners, names, pronouns and preferred name | partial: preferred name and pronouns on `ai/0.2`; partners open |
| Your digital twin | open |
| Pets belonging to characters; every extra mind uses more AI, so ration it: equal shares, your own split, or let them decide, with the disagreements that can cause | open |
| Choose a voice | built on `ai/0.2`: pitch and speed of a voice on your device |
| Personality profile: tune it, answer questionnaires, randomise, or let experience shape it | built on `ai/0.2`: tune, random, questionnaire (public-domain items) and experience |
| History: how personality changed over time, statistics, jobs and game history | built on `ai/0.2`: personality history and jobs done |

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
| Readability for AI crawlers (clean HTML, `llms.txt`) with a stated crawling policy; player pages are never indexed | partial: website `llms.txt`, and crawler rules for the app on `ai/0.2` |

## Later: consoles without a browser (after manual testing)
See [portability](portability.md).

| Item | Status |
| --- | --- |
| Check the state of Godot's free console export and the makers' developer programmes | open |
| Thin Godot client on Windows: sign in, see the creature and town, send actions | open |
| Private repository for console-specific code | open |
| Trial an embedded HTML renderer for menus on the native client | open |

## 0.2: client speed and diagnostics
Built on `ai/0.2-performance`: steady 60 Hz stepping, fewer pictures when nothing moves, clean-up, recording,
benchmark, browser logs and OpenTelemetry. See [diagnostics](diagnostics.md).

| Item | State |
| --- | --- |
| Targets: 60 frames a second on desktop, 30 on a low-end Android, playable in 5 s on 4G | open; owner to confirm |
| Measure on real devices and a device farm; run the benchmark from the pipeline | open; needs devices or accounts |
| Instancing, a shadow budget and a quality setting, guided by those numbers | open |
| Load the 3D view and physics only when needed | open |
| Tracing from a screen to the server; review server and game server log messages and their added details | open |
| Desktop shell: crash capture and Electron tracing; phone and console apps sending batches | open |

## 0.2: Godot as another world adapter, and reach
| Item | State |
| --- | --- |
| `adapters/godot` over the same bridge contract as Luanti, starting from `examples/engines/godot` | open |
| Voxel worlds with Godot's Voxel Tools (its extension build has no web export) | open |
| Reuse server rules, bridge contract, town data, glTF models and translations; three.js stays the main client | open |
| Marketing site: show the engines and worlds supported; outreach to Godot and voxel communities | open |

