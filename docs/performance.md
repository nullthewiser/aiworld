# Performance

This page is the server under load. How the game draws on a device is in [client performance](client-performance.md).

For speed on a player's device, and for logs, see [diagnostics](diagnostics.md).

Load tests are k6, run with `pwsh scripts/load.ps1 -Scenario smoke|load|stress`. CI runs `smoke` and fails at
1% errors or a 95th percentile of 500 ms. Costs derived from these numbers are in [costs](costs.md).

## Results, 2027-01-01
One 2 vCPU, 8 GB test machine that also ran the load generator. Each player acts every two seconds.

| Players at once | Requests a second | Median ms | 95th ms | Errors | Note |
| --- | --- | --- | --- | --- | --- |
| 100, before the fix | 47 | 41 | 84 | 0% | identity service used 66% of a core |
| 100 | 48 | 7 | 15 | 0% | identity service 5% |
| 300 | 143 | 16 | 97 | 0% | |
| 600 | 126 | 78 | 354 | 2.9% | over capacity: sign-ins fail |
| 600, arriving over 2 minutes | 236 | 92 | 485 | 0% | just inside the limit |
| 1000, arriving over 3 minutes | 273 | 1140 | 1720 | 0% | no errors, too slow |
| ramp to 1200, before | 88 | 1900 | 15000 | 27% | |
| ramp to 1200 | 181 | 104 | 2220 | 1% | over capacity |

**The fix:** the gateway asked the identity service about every request. It now keeps a game session for five
minutes.

**Where the CPU goes once players are signed in** (600 players, share of one core): database 47%, game server 43%,
gateway 28%, the two mutual-TLS proxies 26%. Sign-in is the expensive part, so how fast players arrive matters as
much as how many there are.

**Options to get more from one server.** None is measured yet.

| Option | Trade-off |
| --- | --- |
| Profile database writes per action; batch or write less often | Risk of losing the last few seconds on a crash |
| Keep sign-in on the server, send a small cookie (now about 6 KB a request) | Needs a shared store before running two gateways |
| Use the game server's realtime socket instead of one web request per action | More work in the client and gateway |
| Less access logging | Less to debug with |
| Drop the mutual-TLS proxies | Gives up zero trust; not recommended |
| Sign in ahead of time, queue sign-ins at peaks | Slower first screen at busy moments |

**Known next limits:** many players signing in at the same moment; the database; and a sign-in cookie of about
6 KB sent with every request.

## Caching
Files under `/assets` are named after their content and kept for a year, so a release busts the cache by itself.
Pages are checked each time. Anything about a signed-in player is never stored.
