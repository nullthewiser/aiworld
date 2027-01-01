---
name: bug-fix
description: Fix a defect with a known root cause, test first. Use after rca.
---
# Bug fix

1. Write the test that fails because of the bug. Run it and see it fail for that reason. Write it as the `testing` skill says.
2. Make the smallest fix at the cause, not at the symptom. No suppressions, retries or sleeps to hide it.
3. Run that test, then `npm run affected`.
4. Look for the same mistake elsewhere and fix or report it.
5. Add a log or trace at the point where the failure was hard to see. Never log tokens or personal data.
6. Follow `pr-review`. Use a `fix/` or `hotfix/` branch.
