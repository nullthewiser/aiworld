---
name: rca
description: Find the root cause of a failing test, pipeline run or local stack problem before changing anything.
---
# Root cause analysis

1. Collect evidence, do not guess:
   - CI: `gh run view <id> --log-failed`, then `gh run download <id>` for reports, traces, HAR and console logs.
   - Web tests: `npx playwright show-trace <trace.zip>`; read `diagnostics.json` attached to the failed test.
   - Local stack: `docker compose -f infra/stack/compose.yaml --env-file infra/stack/.env logs --since 10m`.
   - Telemetry: run `npm run stack -- --telemetry`, then search Grafana by trace id.
2. Reproduce with the smallest command. If you cannot, say so.
3. Trace from the symptom back to the first wrong state. Check what changed: `git log -p` on the path.
4. State one cause with the evidence that proves it, and what would disprove it.
5. Report: symptom, cause, evidence, fix proposal, and the test that would have caught it. Then use `bug-fix`.
