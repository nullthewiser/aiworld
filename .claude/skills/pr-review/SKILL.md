---
name: pr-review
description: Audit a branch before opening a pull request here. Use when asked to review, prepare or submit changes.
---
# Pull request review

1. Scope: `git diff --stat origin/develop...HEAD`. Over 20000 lines: propose a split.
2. Run, and keep the output: `npm run affected`, `pwsh scripts/quality.ps1`, `pwsh scripts/ci/test.ps1`.
3. Read the whole diff and record a finding for each problem:
   - Correctness: error paths, concurrency (storage version checks), input validation at every boundary.
   - Security: authorisation on each RPC and route, privacy defaults stay closed, no secrets, no new trust in the client.
   - Design: duplicated logic, I/O inside `packages/domain`, missing injection seam, hand-rolled code a library covers.
   - Tests: they would fail if the code were wrong (`testing` skill); failure and negative cases exist; no timed waits; locate by role, label or text.
   - Accessibility for UI; logging and traces for new server paths; docs and diagrams still true.
4. Sweep for slop (`AGENTS.md`, "No slop"): run `pwsh scripts/quality.ps1 lint duplication unused`, then read for
   what tools miss: code a library or framework already provides, the same logic written twice across platforms,
   test files no command runs, and assertions that pass for wrong results. Add a lint rule for a new kind.
5. Fix findings, then rerun step 2. A finding is closed only as fixed, or explained with a reason.
6. Fill `.github/PULL_REQUEST_TEMPLATE.md` with real output. Never tick what you did not run.
7. Add `Assisted-by: <tool> (<model>)` to the commits you helped write.
