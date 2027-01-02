# First run for developers

1. Install [Node 24](https://nodejs.org/), [PowerShell 7](https://github.com/PowerShell/PowerShell),
   [Docker](https://docs.docker.com/get-docker/) and Git.
2. Clone the repository, then run `npm ci`.
3. `npm run dev` starts the web app. `npm test` runs the unit tests.
4. For the whole game with accounts: `npm run stack`, and `npm run test:stack` to check it.

More in [getting started](../getting-started.md). How to branch and send changes: `CONTRIBUTING.md`.

Before pushing, run `npm run check`: style, types, duplicated and unused code, build and unit tests. It needs no Docker.
