# MVP launch gap analysis

As of 2027-01-01. The MVP is the desktop app on your own computer with your choice of AI. "Launch" here means
handing that app to people who are not us. Sizes are rough: S under a day, M a few days, L a week or more.

## Blockers
| # | Gap | Why it matters | Who | Size |
| --- | --- | --- | --- | --- |
| 1 | Never installed or run on Windows | The target platform is untested | owner, then fixes | S to M |
| 2 | The built installer has the AI-loop features but predates the provider list | People would get an older app | session B: rebuild | S |
| 3 | App identity is a placeholder (`com.example.creature`, default Electron icon), and saves go to `%APPDATA%\\@creature\\desktop` | Changing either after release orphans saved games and shortcuts | owner picks name, domain, icon | S |
| 4 | Not code signed | Windows SmartScreen warns or blocks; many people stop there | owner buys certificate | S, plus lead time |
| 5 | No published release: no beta tag, Pages off, no download page, checksums or support address | Nobody can get it or report a problem | owner | S |
| 6 | Cloud providers, platforms and agents have never been called with a real account | Advertised choices may fail on first use | owner supplies keys, or ship them marked "untested" | M |

## Should fix before launch
| # | Gap | Why it matters | Size |
| --- | --- | --- | --- |
| 7 | While a model is writing, the whole local game waits | Slow PCs and slow providers look frozen (up to 2 minutes) | M |
| 8 | No first-run guide: without Ollama the app works but nobody says how to get an AI | Most likely first support question | S |
| 9 | No log file or "copy diagnostics"; the character's loop hides model failures | Problems cannot be diagnosed | S to M |
| 10 | Export omits character memories, and there is no import or restore | A lost or moved PC loses the character | S to M |
| 11 | No updates: people must download again, and saves have no format version | Fixes do not reach people; a later change could break old saves | M |
| 12 | Weather is on by default and sends a city to Open-Meteo; the map loads from the internet | Surprises someone who expects everything to stay local | S |
| 13 | No third-party licence notices shipped with the app | Licence terms of bundled libraries require them | S |
| 14 | No privacy notice or terms shown in the app, including what goes to a chosen cloud provider | Expected for public release; get legal advice | S, plus review |
| 15 | No age guidance or reporting route for AI replies in local mode | Model output is not moderated; children may play | M, decision first |
| 16 | Small local models are not benchmarked: which ones behave well, on what hardware | Poor model choice makes the character dull or slow | M |

## Can wait
Friends and visits on one PC, richer town art, gamepad, travel choices, knowledge-graph memory, mobile, consoles,
hosted platform, marketplace and economy. See the [backlog](backlog.md).

## Suggested order
1. Decide the name, app id and icon (3), then rebuild the installer (2).
2. Install and play on your PC with Ollama (1); try whichever cloud keys you have (6).
3. Fix what that shows, plus 7 to 10 and 12.
4. Sign, publish a beta with notices and a privacy page (4, 5, 13, 14).
