# MVP launch gap analysis

As of 2027-01-01. The MVP is the desktop app on your own computer with your choice of AI. "Launch" here means
handing that app to people who are not us. Sizes are rough: S under a day, M a few days, L a week or more.

## Blockers
| # | Gap | Why it matters | Who | Size |
| --- | --- | --- | --- | --- |
| 1 | No person has played it on a Windows PC (the release build installs and plays it on a build machine) | Looks, speed and a real model are unchecked there | owner, then fixes | S to M |
| 2 | The installer on the beta must be the one built after the final merge | Older builds lack the provider list and the app name | owner: tag the merged commit | S |
| 4 | Not code signed | Windows SmartScreen warns or blocks; many people stop there | owner buys certificate | S, plus lead time |
| 5 | No published release: no beta tag, Pages off, no download page, checksums or support address | Nobody can get it or report a problem | owner | S |
| 6 | Cloud providers, platforms and agents have never been called with a real account | Advertised choices may fail on first use | owner supplies keys, or ship them marked "untested" | M |

A tagged release carries the desktop builds only, and goes out even if the macOS build fails.

## Should fix before launch
| # | Gap | Why it matters | Size |
| --- | --- | --- | --- |
| 8 | The welcome screen links to Ollama and shows the command, but installing it is still up to the player | Some people stop here | M |
| 11 | No automatic updates: **Check for a newer version** opens the releases page, and people download again | Fixes reach only those who look | M |
| 12 | Weather stays on by default and sends a city to Open-Meteo; **Work offline** in Settings turns it and the map off | Owner may prefer off by default | S |
| 14 | The privacy text in the app and on the legal page has had no legal review | Expected for public release | owner, then S |
| 15 | No age guidance for local mode (the app has a link to report a bad reply, as a public GitHub issue) | Model output is not moderated; children may play | owner decision |
| 17 | Open-Meteo is free for noncommercial use only, and "AIWORLD" is a registered US trademark for conferences | Matters if this is sold or promoted | owner decision |
| 16 | Small local models are not benchmarked: which ones behave well, on what hardware | Poor model choice makes the character dull or slow | M |

Fixed since this list was written: replies no longer freeze the app (7), a log file and diagnostics report (9),
licence notices shipped with the app (13), and
backup and restore to move a game between computers (10).

## Can wait
Friends and visits on one PC, richer town art, gamepad, travel choices, knowledge-graph memory, mobile, consoles,
hosted platform, marketplace and economy. See the [backlog](backlog.md).

## Suggested order
1. Tag the beta from the merged code (2). The app is named AIWorld (`io.github.nullthewiser.aiworld`).
2. Install and play on your PC with Ollama (1); try whichever cloud keys you have (6).
3. Fix what that shows, plus 8 and 12.
4. Sign, publish the beta, and have the privacy text reviewed (4, 5, 14). See the [handoff](gtm-handoff.md).
