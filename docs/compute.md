# Lending compute (after the MVP)

Nothing here is built. It is the specification for letting people run some of the work on their own machines,
in the spirit of Folding@home.

## What can and cannot move off our servers
| Work | Can it be lent out? |
| --- | --- |
| Sign-in, saves, economy, who may do what | **No.** A volunteer machine cannot be trusted with other people's accounts |
| AI thinking for a character | Yes. This is the main saving: run it on the owner's own device first |
| Summarising memories, embeddings, art and world generation, simulating offline characters, tests | Yes, as queued jobs |

Lending compute therefore mostly cuts AI spend, not the cost of the game servers.

## Rules
- Off until the person turns it on, visible while it runs, one click to pause or uninstall
- Anything about a person (memories, chat, location) runs only on devices linked to that person. The shared pool
  gets public, non-personal work only
- Jobs are signed, run in a sandbox with no access to files or the local network, and cannot be arbitrary code
- Results from strangers are checked: the same job to several machines, spot checks, and limits on new devices
- No cryptocurrency mining, ever
- Rewards are in-game only until legal advice says otherwise

## Reuse before building
| Need | Candidate | To check first |
| --- | --- | --- |
| Job queue, dispatch, redundancy, schedules and resource limits | [BOINC](https://github.com/BOINC/boinc/wiki/BOINC-overview) (volunteer computing since 2002, used by academia) | Licence fit, branding, account linking |
| Volunteer text and image inference | [AI Horde](https://github.com/Haidra-Org/AI-Horde) | Copyleft licence, privacy, moderation |
| Splitting one large model across machines | [Petals](https://github.com/bigscience-workshop/petals) | Project activity, speed, privacy |
| Local models | Ollama, llama.cpp (already usable with your own AI) | |

Start with a spike on BOINC and on "my own devices run my own character", then decide.

## The app people install
One signed installer per platform that links to an account with a device code; the person can remove a device
from the website. Two modes:

- **Helper** for ordinary computers and phones: small jobs
- **Workstation** for machines with a strong GPU: local model inference

## Limits the person sets
- Global caps: CPU, GPU, memory, disk, network per month
- Schedules: days and hours, each with its own caps; global caps always win
- Automatic pause on battery, low battery, metered network, high temperature, or while the computer is in use
- Which kinds of work they accept, and a plain log of what ran

## Platforms
| Platform | Plan |
| --- | --- |
| Windows, Linux, macOS | First target. Direct downloads and winget, Homebrew, Flathub |
| NVIDIA, AMD and Apple GPUs | Workstation mode |
| Android | Only while charging and on Wi-Fi. Check Play policy; a direct download may be needed |
| iPhone and iPad | Expect foreground use only. Apple restricts background work unrelated to the app |
| Steam | Check Valve's rules before offering it |
| Xbox, PlayStation | Treat as **not possible** unless the platform holder agrees in writing. Play only |
| Browser | Opt-in, while the tab is open, small jobs (WebGPU) |

Store rules change; read the current policy for each store before building for it.

## Dashboards
- Public page: jobs done by volunteers, share of AI work moved off paid providers, estimated money saved
- Grafana: server load, work moved elsewhere, queue depth, failed or rejected results
- Per person: what their devices did, tokens not bought, estimated saving

"Saved" means tokens run locally multiplied by the price of the hosted model they replaced, labelled as an
estimate.

## Order of work
1. Your own desktop runs your own character's AI
2. Measure tokens and cost moved; show them to the owner
3. Job queue with sandbox, caps and schedules, for your own devices
4. Shared pool for public jobs, with result checking
5. More platforms and academic partners
