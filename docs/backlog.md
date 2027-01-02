# Backlog

What is not done yet. Finished work is not listed here.

## Versions

| Version | What it is | Branch | Who |
| --- | --- | --- | --- |
| **0.1 MVP** | The desktop app with a local AI, and getting it to people. Closed to new game features | `release/0.1` | session A |
| **0.2** | Everything after the MVP | `ai/0.2` | session B |

Claim work on the branch `ai/coordination`. How branches work is in `AGENTS.md`.

### Client performance (session C): done, claim released 2027-01-02
0.1 town fixes are merged into `release/0.1` (#30) and `develop` (#35). Benchmarking, diagnostics and the same fixes are
merged into `ai/0.2`; session B owns them from here.

### Claimed 2027-01-02: engine samples and shared payments (session D)
Commits go to `ai/0.2` in small batches, rebased on whatever is there. These rows sit outside session C's batches.

| Rows | State |
| --- | --- |
| Unity and Unreal samples; wild creatures in Luanti | claimed |
| Shared payments: service, wrappers, direct charges, paid jobs using the service | claimed |

### Done and released 2027-01-02: 0.2 bulk build (session C)
Pushed to `ai/0.2`. Source written and tested here; not tried on the local stack or real devices.

| Rows | State |
| --- | --- |
| World: voted local rules enforced, world events, random encounters | done |
| World: places changing with use | partial: ground wears for your own characters only |
| Safety: goal hijack defences, attack set in CI; correlation ids; licences on shared items | done or partial, see `ai/0.2` |
| People: asking other AIs and strangers, moving closer and away, trying a skill first, earned AI allowance | not started: free to claim |
| Safety: schema checks at the screen, incoming webhooks | not started: free to claim |
| TypeScript coverage back to 100% on `ai/0.2` (includes tests for other sessions' newer code) | done |

For the owner: there is no 0.3. Delete `release/0.3`, `ai/next-0.3` and `feature/next-0.3` on GitHub (an agent gets HTTP 403).

### Session D, 2027-01-02: for session C, and the next claim
`ai/0.2` now has `develop` merged and the type, lint, duplication and unused findings fixed (build, lint, knip and unit
tests pass). Coverage, browser and Docker checks were not run. I am not opening the `develop` pull request.
Claimed by session D: scenic rides, moving closer or away, asking strangers, trying a skill first, timed exams,
careers suggested.
Done and released: those, plus adapter signing, caching, faces and sharing a moment. Pushed to `ai/0.2`.
Also on `ai/0.2`: coding standards in `AGENTS.md` and `npm run check`; run it before pushing. Session D also took the
lazy 3D view, simpler-picture setting, Godot world and the engines section of the site.

### 0.2 into `develop` (session C), 2027-01-02
[PR #41](https://github.com/nullthewiser/aiworld/pull/41), `feature/0.2` into `develop`: every check passes except `pr`'s
800 line limit. Waiting for the owner to say whether to merge. Commits on `ai/0.2` after 67dd28e are not in it; whoever
holds `ai/0.2` takes `develop` back into it after the merge (expect small clashes in tests).

Payments: `nullthewiser/packages` #5 merged. Stripe's 2026-09-30 API refused a field the library sent, so checkouts
failed. Session C releases its claims.

## 0.1: what is left
The MVP features are built. What remains is release work, ticked off in the
[go-to-market checklist](gtm-checklist.md):

| Item | Who |
| --- | --- |
| Run the 0.1.0 build on a Windows PC with a real local model, and report what fails | owner |
| Signing certificates and store accounts ([accounts](accounts.md)) | owner |
| Tag the beta, turn on the website, support address, name and privacy decisions ([handoff](gtm-handoff.md)) | owner |
| Fix what testing finds | session A |

Nothing below this line is part of 0.1.

## Before a shared server is opened to others
| Item | State |
| --- | --- |
| Cloud Terraform findings: public ingress/egress (AWS), public IP (GCP); needs a load balancer or an agreed exception | open, decision needed |
| Secrets vault: OpenBao (single node and HA), adapters in C# for AWS, Azure, GCP; CI reads short-lived secrets; no secrets in files | open |
| Proto definitions for our API and events; Buf; OpenAPI/Swagger; generated TypeScript and C# clients, drift check | partial: gRPC to Nakama uses its own protos; only the bridge publishes OpenAPI |
| JSON Forms for settings and integration screens | open |
| HMAC-signed requests for the world bridge (standardwebhooks) | open |
| Image signing (cosign) and SBOMs in publish | open |

## Measure, cost, operate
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
| AI review in the pipeline | open, when there is budget |

## Before a shared server: AI and input security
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
| Property and fuzz tests (fast-check, CsCheck), API fuzzing (Schemathesis), negative and security tests | partial: zero-trust negative tests |
| Load tests (k6), benchmarks, chaos (Toxiproxy, Pumba), tuning, profiling production builds | partial: k6 load tests |
| Sweep for duplication, design patterns, dependency injection, UI decoupled from logic | partial: duplication check passes |
| Accessibility: manual keyboard and screen-reader testing beyond automated WCAG checks | partial |
| Custom analyzers and lint rules | partial: layering and test rules in ESLint, latest .NET analyzers |
| Every local, cloud, cloud-platform and agent AI provider in the desktop app | built; only Ollama run for real ([providers](providers.md)) |

## Platforms
| Item | State |
| --- | --- |
| Location, microphone, camera on web, desktop, mobile (off by default) | partial: plugins added, Electron permission rule |
| Biometric app lock and mobile security settings | partial: plugin added |
| Android and iOS projects committed; server address setting; LAN mode for side-loading | open |
| Release versus developer builds that limit settings and behaviour | open |
| Signed Android release, iOS signing, Windows and macOS code signing | pipeline ready ([signing](signing.md)); needs the owner's accounts |
| Steam upload and Xbox package | partial: Xbox builds; nothing uploaded ([checklist](gtm-checklist.md)) |
| PlayStation | partial: [C++ client core](console-client.md); needs a developer agreement |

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
| Marketing site and docs on GitHub Pages | built; needs Pages turned on. Move to Zensical before May 2027 |

## Game and community
| Item | State |
| --- | --- |
| Open world: building, exploring, cities, community content and level editor | partial: town editor only |
| Hyperfy adapter | open |
| Character and personality designer | partial |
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

## Later: voice, video and moderation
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
| Senses from the game: weather, nearby characters, guardian messages | built (weather only in the desktop app; nearby means your own characters) |
| Bench results for common local models and hardware | open |
| Memory contents in the app; loop usage on the admin dashboards | partial: memory shown in the desktop app; admin dashboards open |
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
| Town: replace the simple scene with CC0 building, road and nature packs; more places | partial on `ai/0.2`: buildings, roads and scenery; no new places |
| Luanti: a starter town with the same four places; link the adapter to accounts and AI | partial on `ai/0.2`: town built; linking untested |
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

## 0.2: daily rhythms, sleep and wellbeing
Asked for by the owner on 2027-01-01. Not part of 0.1.

| Item | State |
| --- | --- |
| Morning, midday and evening tendencies that differ by character (early riser, night owl) | open |
| Sleep cycles: night sleep, tiredness that builds, naps, and what lost sleep does | open |
| Energy over the day, not only a number that rest refills | open |
| Caffeine: a short lift with a cost later; too much or too late brings on insomnia | open |
| Every choice has good and bad effects, now and over the long term, on mind and body | open |

Keep the effects as rules in data, like the other game rules, so they can be tuned and tested without a model.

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
| Gamepad controls (needed for Xbox) | partial on `ai/0.2`: shoulder buttons change screen; no controller tried |
| Native-speaker review of translations | open |
| Use the installed location, camera, microphone and biometric plugins, or remove them | open |

## Later: creating characters and households (after the MVP)
| Item | Status |
| --- | --- |
| Make an animal avatar from uploaded photos or video (digitised), or a person from photos, video or text | open |
| Character creator plus a stock library, with configurable features | open |
| Several characters per player, people and animals, each configured alone or all together | open; today: up to three, configured one at a time |
| Partners, names, pronouns and preferred name | open |
| Your digital twin | open |
| Pets belonging to characters; every extra mind uses more AI, so ration it: equal shares, your own split, or let them decide, with the disagreements that can cause | open |
| Choose a voice | partial on `ai/0.2`: replies read aloud; no picker |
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
| Readability for AI crawlers (clean HTML, `llms.txt`) with a stated crawling policy; player pages are never indexed | partial: website only |

## Later: consoles without a browser (after manual testing)
See [portability](portability.md).

| Item | Status |
| --- | --- |
| Check the state of Godot's free console export and the makers' developer programmes | open |
| Thin Godot client on Windows: sign in, see the creature and town, send actions | open |
| Private repository for console-specific code | open |
| Trial an embedded HTML renderer for menus on the native client | open |
