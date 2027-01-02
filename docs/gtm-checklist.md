# Go-to-market checklist: 0.1

Tick each box as it is done. **You** means only the owner can do it. Account steps are in
[accounts](accounts.md); the secrets are listed in [signing](signing.md). Nothing here has been done with a real
store account yet.

## A. Before anything public
- [ ] **You:** decide the publisher name, and whether you sell anything (Open-Meteo is free for noncommercial use only)
- [ ] **You:** check the name "AIWorld" with someone who knows trademarks ("AIWORLD" is registered for conferences)
- [ ] **You:** set up a support email address and put it on the [contact page](contact.md)
- [ ] **You:** have the privacy text reviewed, and decide the age rating and guidance for AI replies
- [ ] **You:** run the [Windows checklist](windows-test.md) on the 0.1.0 build

## B. Direct download (the first release)
- [x] Installers built and the installed app played automatically on Windows
- [x] Checksums, provenance and release notes on a version tag
- [x] In-app links to report a problem and check for a newer version
- [ ] **You:** [Windows signing](accounts.md#1-windows-signing)
- [ ] **You:** tag `v0.1.0-beta.1`, download it from the releases page and install it
- [ ] **You:** announce with the [launch kit](launch-kit.md)

## C. Website and hosted platform
- [x] Marketing, download, support and legal pages in `docs/`
- [ ] **You:** turn on Pages and merge to `main`
- [ ] **You:** only if you run a shared server: host, domain and sign-in providers ([deploy](deploy.md))

## D. Desktop stores
- [x] [Listing text and store questionnaire answers](store-listing.md) drafted
- [ ] **You:** [Microsoft Store](accounts.md#2-microsoft-store) account and identity variables
- [ ] **You:** [Apple](accounts.md#3-apple-mac-signing-testflight-app-store) membership and Mac signing secrets
- [ ] **You:** try the Mac and Linux builds, which nobody has run
- [ ] **You:** [Steam](accounts.md#5-steam) account, fee, IDs and store page

## E. Mobile
- [x] Android and iOS builds carry our icon, splash screen and version
- [ ] Phones: test on real devices. The app needs a server on mobile; decide who runs it first
- [ ] **You:** [Google Play](accounts.md#4-google-play) account, upload key, 12 testers for 14 days
- [ ] **You:** [Apple](accounts.md#3-apple-mac-signing-testflight-app-store) app record and API key, then TestFlight

## F. Consoles
- [ ] Controller support (not built)
- [ ] **You:** [ID@Xbox](accounts.md#6-xbox) application and concept
- [ ] **You:** [PlayStation Partners](accounts.md#7-playstation) application
- [ ] Native console client (not built; needs approval and SDKs)
