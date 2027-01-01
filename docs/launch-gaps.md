# MVP launch gap analysis

As of 2027-01-01. The MVP is the desktop app on your own computer with your choice of AI. "Launch" here means
handing that app to people who are not us. Sizes are rough: S under a day, M a few days, L a week or more.

## Blockers
| # | Gap | Why it matters | Who | Size |
| --- | --- | --- | --- | --- |
| 1 | Never installed or run on Windows | The target platform is untested | owner, then fixes | S to M |
| 2 | The installer on the beta must be the one built after the final merge | Older builds lack the provider list and the app name | owner: tag the merged commit | S |
| 4 | Not code signed | Windows SmartScreen warns or blocks; many people stop there | owner buys certificate | S, plus lead time |
| 5 | No published release: no beta tag, Pages off, no download page, checksums or support address | Nobody can get it or report a problem | owner | S |
| 6 | Cloud providers, platforms and agents have never been called with a real account | Advertised choices may fail on first use | owner supplies keys, or ship them marked "untested" | M |

If the macOS build cannot get a runner, the tagged release publishes nothing: re-run the failed job.

## Should fix before launch
| # | Gap | Why it matters | Size |
| --- | --- | --- | --- |
| 8 | Help getting an AI is one paragraph on the welcome screen | Installing Ollama is still up to the player | M |
| 10 | Your data can be downloaded, memories included, but not imported | A lost or moved PC loses the character | S to M |
| 11 | No automatic updates: people download again (saves now carry a format version, and a bad one is kept aside) | Fixes do not reach people | M |
| 12 | Weather stays on by default and sends a city to Open-Meteo; **Work offline** in Settings turns it and the map off | Owner may prefer off by default | S |
| 14 | The privacy text in the app and on the legal page has had no legal review | Expected for public release | owner, then S |
| 15 | No age guidance or reporting route for AI replies in local mode | Model output is not moderated; children may play | M, decision first |
| 17 | Open-Meteo is free for noncommercial use only, and "AIWORLD" is a registered US trademark for conferences | Matters if this is sold or promoted | owner decision |
| 16 | Small local models are not benchmarked: which ones behave well, on what hardware | Poor model choice makes the character dull or slow | M |

Fixed since this list was written: replies no longer freeze the app (7), a log file and diagnostics report (9),
and licence notices shipped with the app (13).

## Can wait
Friends and visits on one PC, richer town art, gamepad, travel choices, knowledge-graph memory, mobile, consoles,
hosted platform, marketplace and economy. See the [backlog](backlog.md).

## Suggested order
1. Tag the beta from the merged code (2). The app is named AIWorld (`io.github.nullthewiser.aiworld`).
2. Install and play on your PC with Ollama (1); try whichever cloud keys you have (6).
3. Fix what that shows, plus 8, 10 and 12.
4. Sign, publish the beta, and have the privacy text reviewed (4, 5, 14). See the [handoff](gtm-handoff.md).
