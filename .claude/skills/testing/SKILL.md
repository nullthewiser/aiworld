---
name: testing
description: Write or review tests so they fail when the code is wrong. Use whenever adding or changing a test, a fake, or code that needs one.
---
# Testing

Coverage only shows that a line ran. A test is good when breaking the code makes it fail.

1. Name the behaviour and what would be wrong if it broke. No behaviour, no test.
2. Assert what the code left behind, read back through a fresh call: what was stored, charged, sent or deleted.
   A returned object can look right while nothing was saved.
3. Assert exact values and exact errors (`{ message }`, a code or a class). `assert.ok(result)`, "is greater than 0" and an
   argument-less `assert.throws` also pass for wrong results.
4. Test both sides of every limit: the last value allowed and the first refused. Do the same for times and money.
5. For each rule that refuses (who, privacy, blocked, moderation), test the refusal and that nothing changed.
6. Fakes behave like the real thing where it matters: a store hands out copies and rejects stale versions. A fake that
   is kinder than the real system hides bugs.
7. Inject the clock, randomness and network. Never wait for time or read today's date.
8. Do not write filler: tests of constants, of the fake itself, or calls made only to colour a line. To reach 100%,
   assert what that line does.
9. Screen and browser tests: wait for what should appear, never for a time; no regular expressions and no HTML
   strings; build elements with the DOM and find them by role, label or text. This covers component tests,
   Playwright, the browser scripts in `scripts/` and the Maestro flows.
10. Fakes extend the real implementation when one exists (the backend's fake server is the desktop app's).
11. See the new test fail: break the code it guards, run it, restore. Then run `npm run test:mutation` for logic in
   `apps/*/src` or `packages/*/src` and read the survivors. Each is a missing assertion, or a change that makes no
   difference (say which). Add a file to `mutate` in `stryker.config.json` when it holds rules, money or access.
