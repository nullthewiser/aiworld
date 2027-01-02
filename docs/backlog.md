# Backlog

Everything asked for that is not finished. Order: [MVP](mvp.md) (try it locally) → **Next** (needed to go live)
→ **Later** (after launch). Tags: **built** (works, checked), **source done**
(written; anything unproven is its own row), **partial**, **open**. An open row says what it waits on; one that
says nothing or `ready` can be built now.

## 0.2 status

Version 0.2, branch `ai/0.2`. Bulk source first; refactoring and validation last. Things only a person can do have
step-by-step guides in [setup](setup/index.md).

<!-- progress -->
**58% complete.** Done counts 1, partial one half. Source written is not the same as validated.

| Open items | Count |
| --- | --- |
| Ready to build now | 54 |
| Needs you | 42 |
| Needs Docker | 16 |
| Waits on another item | 21 |

| Area | Done | Partial | Open | Complete |
| --- | --- | --- | --- | --- |
| Next: needed before going live | 6 | 1 | 7 | 46% |
| Next: measure, cost, operate | 6 | 5 | 8 | 45% |
| Required before public launch: AI and input security | 6 | 0 | 2 | 75% |
| Events, notifications, integrations | 2 | 1 | 5 | 31% |
| Quality and testing | 6 | 4 | 2 | 67% |
| Platforms | 5 | 1 | 6 | 46% |
| Operations | 7 | 1 | 8 | 47% |
| Developer experience and AI tooling | 5 | 1 | 3 | 61% |
| Game and community | 6 | 3 | 4 | 58% |
| 0.2: evolution, personality and creature collecting | 13 | 0 | 1 | 93% |
| Integrations, community building and AI as a service | 6 | 0 | 4 | 60% |
| Community making things | 7 | 0 | 2 | 78% |
| Magic and abilities | 4 | 0 | 1 | 80% |
| Ready-made art and animation | 3 | 0 | 1 | 75% |
| Work and trade | 17 | 1 | 12 | 58% |
| Later: scenes, creators and connection | 5 | 3 | 3 | 59% |
| Later: travel, places and communities | 6 | 1 | 2 | 72% |
| Later: AI as a contributor | 0 | 0 | 5 | 0% |
| Later: lending compute | 1 | 1 | 8 | 15% |
| Later: economy, jobs and money | 3 | 1 | 3 | 50% |
| Later: society and world rules | 5 | 2 | 1 | 75% |
| Required before public launch: voice, video and moderation | 5 | 0 | 4 | 56% |
| The continuous AI loop | 21 | 5 | 7 | 71% |
| Later: workflows and automation | 2 | 0 | 5 | 29% |
| Later: world content, in-game skills and AI insight | 6 | 3 | 3 | 63% |
| Later: community, shared learning and the jobs bank | 4 | 1 | 5 | 45% |
| Later: recognising supporters | 9 | 0 | 4 | 69% |
| Later: the world as the interface | 9 | 0 | 2 | 82% |
| Also not built | 7 | 0 | 2 | 78% |
| Later: creating characters and households | 6 | 0 | 3 | 67% |
| Before go-live: performance, client offload and reach | 4 | 1 | 3 | 56% |
| Later: consoles without a browser | 0 | 0 | 4 | 0% |
| 0.2: client speed and diagnostics | 2 | 2 | 2 | 50% |
| 0.2: Godot as another world adapter, and reach | 1 | 2 | 1 | 50% |
| Whole backlog | 195 | 40 | 133 | 58% |
<!-- /progress -->

## Who is doing what
Claims are kept on the branch `ai/coordination`: fetch it before starting something, add a row, and never push to a
branch someone else holds. There are two versions: 0.1 (the first release) and 0.2 (this backlog).

## Hardening the MVP release (owner, 2027-01-01 13:58)
Claim a row in the table above before starting one. Fixes go on `release/0.2`.

| Item | State |
| --- | --- |
| Install and run on the owner's Windows PC with Ollama | open, needs you |
| Local mode says "no internet", but weather is on by default and sends a city guessed from the time zone to Open-Meteo | done: **Work offline** in Settings; weather stays on by default |
| Repeatable local-mode end-to-end test in CI (the proof run is a one-off script) | done: `apps/web/e2e/local.spec.ts` |
| Start the packaged Windows app in CI and check it answers | done: the release build installs it and runs `--smoke` |
| Code signing, so Windows does not warn | open, needs you: certificate |
| Damaged or old save file: the app should say what to do and keep a copy | done: kept aside with a message; saves carry a format version |

## Next: needed before going live
| Item | State |
| --- | --- |
| Fix all lint findings (strict TypeScript rules) | built |
| Cloud Terraform findings: public ingress/egress (AWS), public IP (GCP); needs a load balancer or an agreed exception | open, needs you: a decision |
| OpenBao trial container written | source done |
| Run OpenBao and try it, single node and HA | open, needs Docker |
| C# adapters for AWS, Azure and GCP secret stores | open, ready |
| CI reads short-lived secrets | open, needs you: a cloud account |
| OpenAPI for the bridge; protos for Nakama | source done |
| Proto definitions and Buf for our API and events | open, ready |
| Generated TypeScript and C# clients with a drift check | open, after: our proto definitions |
| JSON Forms for settings and integration screens | open |
| The bridge accepts signed requests | source done |
| Adapters sign their requests instead of sending the token | partial: the Python, Godot and Unity samples sign; Luanti and Unreal still send the token |
| Image signing (cosign) and SBOMs in publish | built on `ai/0.2`, not yet run by the pipeline |
| Kubernetes install test passing in CI | built |

## Next: measure, cost, operate
| Item | State |
| --- | --- |
| Developer setup script (PowerShell, with Pester tests) that installs the local tooling | built; not yet run on Windows |
| k6 smoke limits and rule benchmarks in CI | source done |
| Load at and beyond capacity | open, needs Docker |
| Published cost page | source done |
| Projections from measured numbers | open, after: load at capacity |
| Cost alerts per vendor | open, needs you: a hosting account |
| Shrink the 6 KB sign-in cookie (server-side sessions); survive sign-in bursts | partial: the cookie now holds only a key and the tokens stay in the gateway; sign-in bursts not load tested |
| Levels and per-call server logs | source done |
| Tenant and correlation ids on every line | partial: one correlation id through the gateway, identity service and game server lines; tenants open (there is one tenant so far) |
| Central log collection and AI traffic through our proxy | open, needs Docker |
| Standard container and Kubernetes tags as pipeline variables; cost and infrastructure dashboards | partial: images carry the standard OCI labels from the pipeline and workloads the recommended Kubernetes labels, checked from the rendered chart; cost and infrastructure dashboards are not built |
| PostHog and ClickHouse analytics | open |
| Rate limit per player | source done |
| Queuing, survival mode and graceful degradation | partial: staff can pause the free AI and the rest carries on; requests are not queued |
| Load balancer and slow-request protection | open, needs Docker |
| Canary, blue-green and rolling deployments with alarms | open, needs you: a cluster |
| Offline mode with SQLite and batched sync; smaller payloads | partial: the gateway sends the app’s scripts, styles and models compressed; offline mode and batched sync are not built |
| Coverage to 100% (TypeScript, .NET, PowerShell) and all lint findings | built |
| AI review in the pipeline | open, needs you: budget |

## Required before public launch: AI and input security
| Item | State |
| --- | --- |
| Screening of words to a character | source done |
| Defences against goal hijacking by other AIs and social text | source done |
| One screen in, clean-up out | source done |
| Schema checks at the screen | source done: a town file offered to the library is checked before it is taken (the one kind the game reads as a file) |
| Model-based guards | open, needs you: a model budget |
| AI and any AI-written code run sandboxed (gVisor, no host or player-browser access, deny-by-default network), with tools limited to the virtual world | open, needs Docker |
| Plain replies, tests for known attacks | source done |
| Red-team test set in CI | source done |

Pattern matching alone does not stop prompt injection. The limit on what an AI is able to do is the real control.

## Events, notifications, integrations
| Item | State |
| --- | --- |
| Event library: CloudEvents; in-memory, Redis-compatible (Valkey) and RabbitMQ transports | partial: events have the CloudEvents shape and are posted as signed webhooks; no queue or message-broker transports |
| Cache abstraction: memory, database, Redis (keyv) | open |
| Device notifications while the game is open | source done |
| Push when the game is closed | open, needs you: Apple and Google push keys |
| Discord, Slack and signed events out | source done |
| Incoming webhooks | open, ready |
| Email | open, needs you: a mail provider |
| Social: X, Facebook, Instagram, WhatsApp through official APIs (need app keys and platform approval) | open, needs you: app keys |

## Quality and testing
| Item | State |
| --- | --- |
| Test pyramid everywhere: unit, integration, end to end for services, game, web, Electron, mobile, infrastructure | partial |
| .NET unit and integration tests | built |
| fast-check properties and negative tests | source done |
| CsCheck and API fuzzing | open, needs Docker |
| Coverage measurement with enforced thresholds | built |
| k6 tests and rule benchmarks | source done |
| Chaos tests and profiling production builds | open, needs Docker |
| Sweep for duplication, design patterns, dependency injection, UI decoupled from logic | partial: duplication check passes |
| Accessibility: manual keyboard and screen-reader testing beyond automated WCAG checks | partial |
| Custom analyzers and lint rules | partial: layering and test rules in ESLint, latest .NET analyzers |
| Tests that fail when the code is wrong: mutation testing, assertion lint, `testing` skill | done for TypeScript rules (about 91% caught, floor 90); screens, .NET, Pester and live-server tests open |
| Every local, cloud, cloud-platform and agent AI provider in the desktop app | built; only Ollama run for real ([providers](providers.md)) |

## Platforms
| Item | State |
| --- | --- |
| Location, camera, microphone and biometric plugins: removed as unused; add each back with the feature that needs it | done: removed as unused |
| Plugins added and permission rule | source done |
| Features that use them, or remove them | done: removed |
| Plugin added | source done |
| Lock screen and mobile security settings | open, ready |
| Try on a phone | open, needs you: a device |
| Android and iOS projects committed; server address setting; LAN mode for side-loading | partial: the apps have a server address setting and can join a server on the home network; the Android and iOS projects are generated by the pipeline, not committed |
| Release versus developer builds that limit settings and behaviour | open |
| Signed Android release, iOS signing, Windows and macOS code signing | open, needs you: certificates |
| Xbox build | source done |
| Steam upload and Xbox package submitted | open, needs you: store accounts |
| PlayStation | open, needs you: developer agreement |

## Operations
| Item | State |
| --- | --- |
| DigitalOcean and Google Cloud image definitions | source done |
| Local image variant | open, ready |
| Build the images once | open, needs you: cloud accounts |
| Terraform: local and remote environments, remote state | partial |
| Machine setup scripts for developers and build machines | built: `scripts/setup.ps1` |
| GitHub and Gitea runners; others written | source done |
| Test GitLab, Azure DevOps and CodeBuild runners | open, needs you: accounts |
| Images built | source done |
| CI uses the images; build once and promote | open, ready |
| Dagger module shared by every CI system | open, needs Docker |
| Single-container "monolith" option | open |
| CI actions pinned and Dependabot | source done |
| Pin container images by digest | open, needs Docker |
| Backup and restore scripts | source done |
| Try restore against a real stack | open, needs Docker |
| Database migrations | source done: the game server’s migrations run before it starts (`infra/stack`, `infra/nakama`) |

## Developer experience and AI tooling
| Item | State |
| --- | --- |
| Dev container and run configurations written | source done |
| Open and check the dev container | open, needs Docker |
| Android SDK and emulator setup without Android Studio | partial: `docker/android.Dockerfile` installs the SDK; no emulator setup |
| Skills for front end, back end, DevOps, API, game development | built: front end, back end, DevOps, API and game development, with eval suites (not run) |
| Plugin with a codebase-memory MCP server; index in CI with Git LFS; kept fresh during development | open |
| Eval suites written | source done |
| Paid eval runs, or runs with a local model | open, needs you: approval or a local model |
| AGENTS.md | built |
| Marketing site and docs on GitHub Pages | built; needs Pages turned on. Move to Zensical before May 2027 |

## Game and community
| Item | State |
| --- | --- |
| Aging, nature and nurture, parent factor, co-parenting, invites, visits, wallet, jobs, leaderboard | built: rules, server calls and screens |
| Town editor and shared building | source done |
| Exploring beyond the town | source done: expeditions to the forest, hills, coast and city, with things to collect (no new 3D scenery) |
| Cities | partial: a character can spend a day in a city and bring things home; there is no city to walk around or live in |
| Luanti adapter | built |
| Hyperfy adapter | open |
| Character and personality designer | partial |
| Real-world map, weather, locality, language | built |
| Link social accounts; donations; discreet advertising; paid hosted AI with budgets | partial: daily AI budgets per account, character and in total are built; linking social accounts, donations, advertising and paid hosted AI are not |
| Compute sharing from players' devices (opt in) | open |
| Trial LiteLLM container written | source done |
| Run the gateway and try it | open, needs Docker |
| Tracing with Langfuse | open, needs Docker |

## 0.2: evolution, personality and creature collecting (owner, 2027-01-01)

Built in large passes on `ai/0.2`. Reuse open-source parts first. Borrow ideas from creature-collecting games, never
their names, characters or art.

| Item | Reuse | State |
| --- | --- | --- |
| Personality engine: manner and leanings from nature and nurture, used when a character talks | own rules, as data | built on `ai/0.2` ([details](growth.md)) |
| Personality drives what a character does by itself, with and without an AI model | `mistreevous` (MIT) behaviour trees | built on `ai/0.2` ([details](growth.md)) |
| Personality history: how a character has changed | | built on `ai/0.2` ([details](growth.md)) |
| Characters evolve new forms from upbringing and where they spend time | | built on `ai/0.2` ([details](growth.md)) |
| Seasons, regrowth and familiar places | `simplex-noise`, `pure-rand` (MIT) | source done |
| Places visibly changing with use | Ground wears around places your own characters know and places the whole town uses | source done |
| Characters find their own way around places | `recast-navigation` (MIT) | built on `ai/0.2` ([details](growth.md)) |
| In the game and the town | own rules | source done |
| Wild creatures in Luanti (`creature_bridge.wild = true`) | | source done |
| Companions with work skills who help at places | | built on `ai/0.2` ([details](growth.md)) |
| Breeding: young inherit traits and looks | | built on `ai/0.2` ([details](growth.md)) |
| Diary of life events, in CloudEvents shape | own rules | built on `ai/0.2`; not yet sent anywhere |
| Picture this moment: description for any generator | | built on `ai/0.2` ([world models](world-models.md)) |
| Optional world model view (Genie 4, Matrix-Game) | [world models](world-models.md) | open: needs price and terms; try Matrix-Game on a strong PC |

## Integrations, community building and AI as a service (owner, 2027-01-01)

| Item | State |
| --- | --- |
| Catalogue of integrations: what each costs whom and whether it works | built on `ai/0.2`: in Settings and on the website |
| Town files: build, share and load | built on `ai/0.2`, with a browser test |
| Ready-made towns in the game | source done |
| Gallery with review and licence checks | source done: the library filters by kind, entries are reviewed and state a licence, and a shared town can be visited |
| One setup screen as the entry point: pick how your character talks and which world you use | source done: before you have a character, on the desktop and online, the first screen asks how it talks and which town |
| World generators as opt-in add-ons with your own key (Genie 4) or your own hardware (Matrix-Game) | open; [notes](world-models.md) |
| Routing, caching and per-player limits | source done |
| Hosted service with shared capacity | open, needs you: hosting, billing and terms |
| Paying for add-ons or hosted AI | open, needs you: legal and payments |
| Revenue or credit for people who build worlds | open, after: paid add-ons |

## Community making things (owner, 2027-01-01)

| Item | Reuse | State |
| --- | --- | --- |
| Towns from the Tiled map editor, both ways | [Tiled](https://www.mapeditor.org/) | built on `ai/0.2` ([how](modding.md)) |
| Model and texture packs with licence and file checks; starter pack | `gltf-validator` | built on `ai/0.2` |
| Calls other block world mods can use | Luanti | built on `ai/0.2`; Lua tests not run |
| Python sample and Godot script | bridge contract, Godot | source done |
| Run the Godot, Unity and Unreal samples | | open, needs you: the three editors |
| Unity and Unreal samples (`examples/engines`) | | source done |
| Guide for makers and an issue form for sending art | | built on `ai/0.2` |
| Publish the block world mod on ContentDB | ContentDB | open, needs you: choose a licence |
| Character models from packs | Blockbench, Blender | source done: a pack can bring bodies ([how](modding.md)); one is chosen when a character is created, starting with Kenney's animated figure |

## Magic and abilities (owner, 2027-01-01)

Pick a class of abilities, or live a normal life. Our own names, art and effects. Reuse open material, do not copy
another game's classes, spells or art.

| Item | Reuse | State |
| --- | --- | --- |
| Paths (or normal), abilities with cost, rest and ranks, as rules data | own rules | built on `ai/0.2` |
| More paths, abilities that affect others or the world, skill trees | [D&D SRD 5.2](https://www.dndbeyond.com/srd) (CC BY 4.0, needs attribution) as a design reference | source done: gardener and bard paths; a second ability opens after practice and reaches your other characters. No world effects |
| Spell and ability effects you can see | `three.quarks` or similar particle library; check licence | built on `ai/0.2`: a sparkle in town, off when the device asks for less motion |
| Abilities in the block world and other engines | Luanti mana mods; [godot-gameplay-abilities](https://godotengine.org/asset-library/asset/3847) for Godot; check licences | open |
| Makers add their own paths in packs | | source done: a pack can bring paths and abilities with their own names, within limits; the starter pack adds Lamplighter |

## Ready-made art and animation (owner, 2027-01-01)

| Item | Reuse | State |
| --- | --- | --- |
| Kenney buildings, nature and play pieces as packs; a town made from them | [Kenney](https://github.com/KenneyNL) (CC0) | built on `ai/0.2` |
| Moods shown with Quaternius animations (dance, sit, shake head) | RobotExpressive (CC0) | built on `ai/0.2` for robots |
| Humans and animals with Quaternius animations | [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) and animal packs (CC0) | open, needs you: download the packs |
| Character models chosen from packs, including Kenney's animated character | | source done: a pack can bring bodies ([how](modding.md)); one is chosen when a character is created, starting with Kenney's animated figure |

## Work and trade (owner, 2027-01-01)

Freelance work as a feature of the platform, in the way Upwork works, for people and their AI.

| Item | State |
| --- | --- |
| Post jobs paying in-game coins and goods, real money or something offered in words | built on `ai/0.2`; coins and goods held until accepted |
| Proposals, hiring, a message thread on each job, handing in and accepting | built on `ai/0.2` |
| Work profiles and star reviews | built on `ai/0.2` |
| Categories and search | built on `ai/0.2` |
| API keys limited to the permissions the owner ticks | built on `ai/0.2` |
| Disputes settled by staff | built on `ai/0.2`: staff give to the worker or return to the poster from their own queue; either side can appeal |
| AI proposes and does jobs by itself, only with a key its owner gave that permission | built on `ai/0.2` (`node scripts/mind.mjs work`) |
| Trading coins and goods between players and their AI | built on `ai/0.2` |
| Stripe payment source | source done |
| Run it against Stripe | open, needs you: Stripe account and legal review |
| Coin milestones and job alerts | source done |
| Money milestones | open, after: Stripe run |
| One payment adapter: the market talks to an interface, and each provider is an adapter behind it | source done |
| Stripe sandbox and local tooling: setup guide, local stand-in, sandbox steps | source done |
| Try the stand-in and a sandbox end to end | open, needs you: a Stripe account (the stand-in needs Docker) |
| Tests a payment adapter must pass, against a stand-in | built on `ai/0.2` |
| PayPal adapter (multiparty), built and tried in the PayPal sandbox | open, needs you: a PayPal developer account |
| PayPal live use | open, needs you: PayPal platform approval |
| Alipay through Stripe; direct charges on our kind of Stripe account need access from Stripe | open, needs you: ask Stripe |
| Alipay's own service (global.alipay.com) as a separate adapter, for where Stripe is not offered | open, needs you: an Alipay merchant account |
| The player or server owner chooses from the providers that work in their country and currency | open, after: payment adapter |
| Shared payment package (Stripe and PayPal, .NET) in the private packages repository | source done |
| List of shared packages this project references, with build links | built |
| Replace the built-in Stripe adapter with the shared library | done in source; not run against Stripe or a built service image |
| Encrypt the link between the game server and the payments service (rule: internal calls use TLS) | open |
| Publish a payments service image that people outside the project can pull | open, after: owner approves a public release |
| Direct charges with no fee in the shared package | source done |
| A real Alipay adapter in the shared package | | open, ready |
| Hourly contracts and attachments | partial: jobs paid by the hour in coins; attachments wait on file storage |
| Age limit, terms and legal review before real money | open: a person must do this |

## Later: scenes, creators and connection (post-MVP)
| Item | State |
| --- | --- |
| Mood animations and shadows | source done |
| Faces | source done: anyone without a model has eyes and a mouth that follow their mood |
| Montage scenes with audio for moods (angry, sad, happy, disappointed): shared templates, tailored to each character | partial: a character’s screen plays a short moment for how it feels (its face, three lines with its name, a few notes made on the device); not a drawn montage, and no angry or disappointed moods |
| Alerts, updates and sharing of those scenes for owners and their network | partial: while the app is open you are told when a character turns happy or sad, and a moment’s words can go to the device’s share sheet; nothing when the app is closed, and no scenes shared inside the game |
| AI video journal and diary: the character may choose to take part; subscriptions | open |
| Linking between players with roles | source done |
| Live sharing | partial: a moment can be shared through the device’s share sheet; nothing is streamed live |
| Donations and creator earnings | open, needs you: payments and legal |
| Screened messages between players | source done |
| Calls | open, needs you: a voice service |
| Random encounters in the world | source done |

Before any of the social and creator items: opt-in consent from every guardian, age rules, moderation and
reporting, licensing for audio and video, and safety rules for contact between strangers and meeting in person.

## Later: travel, places and communities
| Item | State |
| --- | --- |
| Communities with an optional rough area | source done |
| Moving closer to others | source done: choose a neighbourhood on `ai/0.2`; characters who share one gain more from meeting |
| Ways and fares | source done |
| Scenic rides and moving away | source done: three rides and moving house, on `ai/0.2` |
| Money needs, credits that refill over time, earning in game; choosing how to spend time and resources | built on `ai/0.2`: pocket money, jobs, spending limit |
| Asking guardians, shaped by shyness | source done |
| Asking other AIs and strangers | partial: asking a stranger is built; asking another AI is not |
| Earning real money | open, needs you: legal advice |
| Fines, losses from neglect, crimes, jail sentences; live through them or fast forward | open |

## Later: AI as a contributor
| Item | State |
| --- | --- |
| Characters read the public source through a code index and propose improvements | open, after: code index |
| They open pull requests that pass the same gate as people and need human approval; never merge themselves | open, after: code index |
| Art from inside the game engine: animations, shading, meshes, world pieces, music and poetry | open |
| In-game reward for accepted work; penalties for slop, security holes or attempts to weaken safeguards | open, after: pull requests |
| Characters organise, persuade each other and collaborate, or keep to themselves | open |

An AI contributor must not be able to change the gate, its own permissions or its reward rules.

## Later: lending compute
Specification: [compute](compute.md).

| Item | State |
| --- | --- |
| Own devices run your own character's AI; workstation mode for local inference | partial: the desktop app runs your characters’ AI on this computer; other devices cannot lend it and there is no workstation mode |
| Spike: BOINC and AI Horde instead of writing a dispatcher | open |
| Signed cross-platform installers, account linking by device code, store listings | open |
| Global and scheduled caps; pause on battery, heat, metered network or use | open |
| Result checking by agreement | source done |
| Sandbox for jobs | open, needs Docker |
| Signed jobs | open, ready |
| Dashboards: load, work moved off servers, tokens and money saved (overall and per person) | open |
| Academic partners | open, needs you |
| Consoles | not planned unless the platform holder agrees |

## Later: economy, jobs and money
| Item | State |
| --- | --- |
| Costs and pay are data | source done |
| One definition for economies, jobs and activities | open, ready |
| Jobs: promoting the platform, bringing in new players, developing (in game, or on outside marketplaces), contributing, volunteering, moderating | built on `ai/0.2`: every kind is in the jobs bank, paid in game; outside marketplaces are under real money below |
| Players spend earnings as they like, with extra reward for putting it back into the world: perks, leaderboard standing, marketing-site features | partial: coins can be given back to the town, with a leaderboard; perks and marketing-site features not built |
| Daily coin limit | source done |
| Approval before real-money actions | open, after: Stripe run |
| Real money earned or spent, including outside marketplaces | open, needs you: legal advice |

## Later: society and world rules
| Item | State |
| --- | --- |
| Local rules by vote | source done |
| Game enforces voted local rules | source done |
| Local rules pass by vote | source done |
| Other political systems and influence | open, after: enforced local rules |
| Manage rules and settings from the admin portal; decide what stays in code | partial: staff set the announcement, read-only, the AI pause and the daily free-AI limits on the Staff screen; other rules are data files that change with a release |
| Rules engine from an existing library (today: json-logic) with versioning, preview and rollback | partial |
| Invented festivals | source done |
| World events and disasters | source done |

## Required before public launch: voice, video and moderation
| Item | State |
| --- | --- |
| Audio and video between players and AIs | open |
| Town described in words | source done |
| Audio and video captions | open, after: audio and video |
| Text filtering | source done |
| Audio and video filtering | open, after: audio and video |
| Report a player or an AI, by players and by AIs | built on `ai/0.2`: players report people and messages; an AI can report with a key that allows it |
| Blocks, cool-downs, penalties; bans need a moderator's approval; appeals | built on `ai/0.2` (Community screen): sanctions, second moderator for bans, appeals, friend block |
| Consent given and withdrawn | source done |
| Retention rules | open, needs you: legal advice |

## Later: community-hosted worlds
Specification: [worlds](worlds.md). Open: register and link a world, private and listed directory, limited tokens,
signed releases, central revoke, host terms, travel between worlds, load moved off our servers.

## The continuous AI loop (core of the product)
First version is built: see [the AI loop](ai-loop.md). Not built, in order:

| Item | Status |
| --- | --- |
| Senses from the game: place and travel time | built |
| Senses from the game: weather, nearby characters, guardian messages | built (weather only in the desktop app; nearby means your own characters) |
| Bench results for common local models and hardware | open, needs you: a PC with local models |
| Loop usage shown to guardians (as the runner reports it) | built |
| Memory shown in the desktop app | source done |
| Loop use on the admin dashboards | source done: a player’s last week, and totals across all players |
| Pace, memory allowance and taught notes in the app | built |
| Choosing the loop's model in the app, and a packaged runner | built for the desktop app: the model is picked in Settings, the runner is built in |
| Platform-hosted loops, metered per account | open |
| Memory size and thoughts a day | source done |
| Disk, bandwidth, archive and getting more | partial: the runner can archive what a full memory would forget (`mind --archive`); the server meters no stored bytes or bandwidth, and nothing reads the archive back or gets more |
| Web, social, photo, video and camera senses, consent first, after input defences | open, after: input defences |
| Journal, stories and poems | source done |
| Pictures | source done: 10 by 10 pictures on the Community screen, private or shared; a character draws one when asked (`mind:draw`) with a key that allows it |
| Trading or giving away spare allowance; real money only after legal advice | partial: a player can give unused free AI for the day to a friend; trading it is not built, and real money waits on legal advice |
| One sandboxed intake for uploads and web pages (MarkItDown candidate), with provenance labels | open |
| Harness contract and adapters (DeerFlow 2.0, Gas Town, FreeHand, custom), sandboxed | partial: one contract, with the built-in harness and your own over HTTP (`mind --harness`); no adapters or sandbox for the named harnesses |
| Skills per character with platform defaults and reviewed sharing | source done: ready-made skills, skills shared in the library after review, and free text, per character |
| Media shrinking for context and storage (images, audio, video), with retention | open |
| Per-item and per-source access grants between people, characters and games, enforced on the server | partial: a journal entry or picture can be shown to one named player, checked by the server; no grants for a whole source, for characters or games, and none that expire |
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
| Characters learn about places and routes, and use that when deciding | built on `ai/0.2`: they get better at places they use and are told which they know when deciding |

### Memory as a "brain"
After the MVP: take experiences in (ingestion and digestion), find them again (retrieval, RAG) and connect them
(a knowledge graph).

| Item | Status |
| --- | --- |
| Size-limited memory that forgets the least important, oldest first | built, on the runner |
| Separate, limited allowances for the platform, each environment and each character | source done: a daily limit for each player, each character and everyone together, set per environment ([how](ai.md)) |
| Recall of related memories | source done |
| Knowledge graph behind one interface | open, ready |
| Choose what to keep or forget, pay for more, or trade | partial: keep or forget memories in the desktop app; paying for more and trading not built |

## Later: workflows and automation (after the MVP)
| Item | Status |
| --- | --- |
| One list of standard events and actions, as the shared vocabulary (CloudEvents) | built on `ai/0.2`: [events and actions](events.md), sent as CloudEvents |
| Workflow engine from [Elsa Workflows](https://github.com/elsa-workflows/elsa-core) (open source, .NET), as its own service | open; confirm licence and version when starting |
| Routines and limits, shared in the library | source done |
| Agents, skills and actions built by players | open, after: workflow engine |
| Tailored or evolving (genetic) workflows, scored against goals the player sets | open, after: workflow engine |
| Admins manage rules, rewards and events with the same engine, in the admin portal (Elsa Studio) | open, after: workflow engine |
| Definitions kept as code: exported, reviewed, versioned and tested, with code generation for custom activities | open, after: workflow engine |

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
| Town, positions and speech | source done |
| Link Luanti to accounts and AI | open, needs Docker |
| Players build shared projects with undo | source done |
| Characters build, within limits | source done: if you allow it, your character helps with one other player’s shared build a day while out exploring |
| Write, share and teach skills | source done |
| Trying a skill out first | source done: one try a day of a first ability |
| In-game workflow and agent creator (with the workflow engine below) | open, after: workflow engine |
| More than one harness, chosen by the player or by the AI itself | partial: a player can point their runner at their own harness; the AI does not choose one |
| Record which skill and harness was used, and who chose it, in OpenTelemetry | open |
| Players and AI see use, cost and outcome per skill and harness; the same for admins | partial: a guardian sees how many of a character’s thoughts their own harness decided, beside daily use; nothing per skill, no cost or outcome, and nothing for admins |
| Compare harnesses and models with evals, tune, then pin | partial: `mind:bench --harness` measures your own harness the way it measures a model; nothing scores the choices or pins a winner. Pinning and evals exist for the repo ([testing](ai-testing.md)) |

## Later: community, shared learning and the jobs bank (after the MVP)
| Item | Status |
| --- | --- |
| Forums, profiles and leaderboards for players and developers; use an existing forum (for example Discourse, GPL) with our sign-in | open |
| A library, in and out of the world, where players and AI publish skills, context, harness settings and game items | built on `ai/0.2` (Community screen): skills, routines, towns, items and AI settings |
| Screening and a person approves | source done |
| Signing and versions | partial: a published library entry can be offered as a new version, which replaces it once approved; signing is not built |
| AI optimises itself for its own tasks: tries a variation, evals it against the current one, keeps it only if better and within budget | open |
| Ideas shared in the library | source done |
| AI proposer of changes, rate-limited | open, needs you: a model budget |
| In-game pay claimed, approved and paid | source done |
| Real-money jobs in the bank | open, after: Stripe run |
| Real-money earnings outside the platform (for example a sale on eBay) are only known if the player records them; mark them self-reported, never pay on them | open; needs legal and tax review |

## Later: recognising supporters (after the MVP)
One record per contribution, shown to the person, on leaderboards if they opt in, and in the admin portal.

| Item | Status |
| --- | --- |
| Link a GitHub account; record merged pull requests, reviews and issues from GitHub's webhooks (commit text alone proves nothing) | open |
| Hosts record it | source done |
| Platform measures uptime and players | open, needs Docker |
| Shared tasks accepted by agreement | source done |
| Credit for lent compute, safe from collusion | open, ready |
| Record donations and other help (moderation, art, translations, support) | built on `ai/0.2` (Community screen) |
| Records, staff checks and coin payouts | source done |
| AI allowance earned, and correction entries | source done: verified help also earns free AI for that day (200 tokens a coin); staff taking a reward back takes the unused allowance too |
| Anti-cheating: nothing the contributor's own machine reports is rewarded unchecked; rate limits and review for large awards | built on `ai/0.2`: staff check every rewarded entry, never their own; daily limits and a cap on each award |
| Own entries, leaderboard, badges and rewards | source done |
| Admin view and analytics | source done: staff see contributions by kind, what is waiting and the coins earned |
| Setup guide | source done |
| Legal and tax review | open, needs you: an adviser |

## Later: the world as the interface (after the MVP)
Design: [the world is the interface](world-design.md).

| Item | Status |
| --- | --- |
| Hours and fees | source done |
| Capacity and travel time | source done: journeys take time, and the school, workshop and library each have room for only so many an hour |
| Library: search over versioned, cached guidelines, place rules and careers, available offline | source done: places, courses, careers, trips and the draft guidelines can be searched offline on the Community screen; the guidelines still need the owner’s approval |
| Courses and certificates | source done |
| Timed exams and revoking access | source done: timed exams, and staff can take back a pass |
| Workshop: the sandbox as a bookable place with metered tools | open, after: sandbox |
| Shared projects with coin price and undo | source done |
| Materials and build time | source done: fountains, trees and houses need finds from trips beyond town, and take hours to finish after the last helper |
| Next course suggested | source done |
| Careers and collaborators suggested | source done: careers, and what your own characters could do together; friends’ characters are not considered |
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
| Enter VR button | source done |
| Hand controls | source done: in a headset, point at the ground and pinch or pull the trigger to move there; trying it on a headset is its own row |
| Try on a headset | open, needs you: a headset |
| Shoulder buttons and right stick | source done |
| Full menu navigation by gamepad | source done: direction pad, A, B and shoulder buttons; not tried on a device |
| Account deletion and data export | built |
| Native-speaker review of translations | open, needs you: speakers |
| Use the installed location, camera, microphone and biometric plugins, or remove them | done: removed |
| Made-up API key in `ai.test.ts` history | done: history rewritten |

## Later: creating characters and households (after the MVP)
| Item | Status |
| --- | --- |
| Make an animal avatar from uploaded photos or video (digitised), or a person from photos, video or text | open |
| Character creator plus a stock library, with configurable features | source done (six ready-made characters, `rules/stock.json`, picked in the character creator and then changed freely) |
| Several characters per player, people and animals, each configured alone or all together | built on `ai/0.2`: up to three, each alone or one pace for all |
| Partners, names, pronouns and preferred name | built on `ai/0.2` |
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
| Hashed files kept for a year | source done |
| Longest cache times for the remaining files | source done: models, towns and icons are kept a day and refreshed in the background |
| Free CDNs for static files and downloads (GitHub Pages and Releases, jsDelivr, Cloudflare free tier), with self-hosting as the fallback | partial: the website and docs are on GitHub Pages, installers on GitHub Releases and images on the GitHub registry; jsDelivr and Cloudflare are not used for the app’s files |
| Search and sharing markup on the website and app: titles, descriptions, Open Graph, structured data, sitemap, robots rules | built for the website: social cards and `llms.txt`; open: robots rules (needs our own domain), structured data and the app |
| Readability for AI crawlers (clean HTML, `llms.txt`) with a stated crawling policy; player pages are never indexed | built on `ai/0.2`: [crawling policy](crawlers.md), website `llms.txt` and `robots.txt` for the app |

## Later: consoles without a browser (after manual testing)
See [portability](portability.md).

| Item | Status |
| --- | --- |
| Check the state of Godot's free console export and the makers' developer programmes | open |
| Thin Godot client on Windows: sign in, see the creature and town, send actions | open, needs you: a Windows PC |
| Private repository for console-specific code | open, needs you |
| Trial an embedded HTML renderer for menus on the native client | open |

## 0.2: client speed and diagnostics
Built on `ai/0.2-performance`: steady 60 Hz stepping, fewer pictures when nothing moves, clean-up, recording,
benchmark, browser logs and OpenTelemetry. See [diagnostics](diagnostics.md).

| Item | State |
| --- | --- |
| Targets: 60 frames a second on desktop, 30 on a low-end Android, playable in 5 s on 4G | open; owner to confirm |
| Measure on real devices and a device farm; run the benchmark from the pipeline | open; needs devices or accounts |
| Instancing, a shadow budget and a quality setting, guided by those numbers | partial: repeated scenery is drawn once per model, and a simpler-picture setting turns off shadows and extra pixels; not yet tuned from device measurements |
| Load the 3D view and physics only when needed | source done: loaded the first time the world is shown |
| Tracing from a screen to the server; review server and game server log messages and their added details | source done: each call from a screen carries an id that is on the gateway and game server log lines, failed calls are noted with it, and faults in the server code are logged as errors; a development connection straight to the game server sends no id |
| Desktop shell: crash capture and Electron tracing; phone and console apps sending batches | partial: the desktop app keeps crash dumps and records a trace when asked, both only on this computer; phone and console apps do not send batches |

## 0.2: Godot as another world adapter, and reach
| Item | State |
| --- | --- |
| `adapters/godot` over the same bridge contract as Luanti, starting from `examples/engines/godot` | source done: `adapters/godot`, not yet run in Godot |
| Voxel worlds with Godot's Voxel Tools (its extension build has no web export) | open |
| Reuse server rules, bridge contract, town data, glTF models and translations; three.js stays the main client | partial: the Godot world reuses the bridge contract and town data; models not yet |
| Marketing site: show the engines and worlds supported; outreach to Godot and voxel communities | partial: the site lists engines and worlds; outreach needs a person |

