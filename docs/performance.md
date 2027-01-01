# Performance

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
| ramp to 1200, before | 88 | 1900 | 15000 | 27% | |
| ramp to 1200 | 181 | 104 | 2220 | 1% | over capacity |

**The fix:** the gateway asked the identity service about every request. It now keeps a game session for five
minutes.

**Known next limits:** many players signing in at the same moment; the database; and a sign-in cookie of about
6 KB sent with every request.

## Caching
Files under `/assets` are named after their content and kept for a year, so a release busts the cache by itself.
Pages are checked each time. Anything about a signed-in player is never stored.
