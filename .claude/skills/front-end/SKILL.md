---
name: front-end
description: Build or change a screen in the web, desktop or mobile app. Use for anything under apps/web.
---
# Front end

1. Use an Ionic component or a VueUse function before writing your own. Timers, event listeners, the gamepad and
   storage are VueUse's; focusable elements are tabbable's. Search `src` for an existing helper before adding one.
2. Keep logic out of `.vue` files: put it in a plain `.ts` module and test that.
3. Every string goes in the translation files, in all languages.
4. Label every control; the accessibility check runs on each screen.
5. Never put a secret or a token in front-end code; calls go through the gateway.
6. Finish with `npm test` and `npm run test:e2e`, and look at the screen at phone width.
