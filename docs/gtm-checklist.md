# Go-to-market checklist: 0.1

Start with the [release guide](release-guide.md): it gives the steps in order. Tick each box as it is done. **You** means only the owner can do it. Account steps are in
[accounts](accounts.md); the secrets are listed in [signing](signing.md). Nothing here has been done with a real
store account yet.

## Progress
Counted from the boxes below, on 2027-01-01. A box marked **You** is the owner's; the rest are the team's.

| Whose | Done | Left |
| --- | --- | --- |
| Team | 17 of 17 (100%) | Proving an automatic update, once two releases exist |
| Owner | 0 of 19 (0%) | Start with the Windows test, then signing and the beta tag |

"Done" means built and checked on build machines and simulators. No physical PC, phone or console has been used.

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
- [x] The installed Windows app and the AppImage update themselves (not yet proven with two real releases)
- [ ] **You:** [Windows signing](accounts.md#1-windows-signing)
- [ ] **You:** tag `v0.1.0-beta.1`, download it from the releases page and install it
- [ ] **You:** announce with the [launch kit](launch-kit.md)

## C. Website and hosted platform
- [x] Marketing, download, support and legal pages in `docs/`
- [ ] **You:** turn on Pages and merge to `main`
- [ ] **You:** only if you run a shared server: host, domain and sign-in providers ([deploy](deploy.md))

## D. Desktop stores
- [x] [Listing text and store questionnaire answers](store-listing.md) drafted
- [x] Signing and store upload steps in the release pipeline ([signing](signing.md))
- [x] The installed Mac and Linux apps are played automatically in the release build
- [x] Steam depots for Windows, Linux and macOS
- [ ] **You:** [Microsoft Store](accounts.md#2-microsoft-store) account and identity variables
- [ ] **You:** [Apple](accounts.md#3-apple-mac-signing-testflight-app-store) membership and Mac signing secrets
- [ ] **You:** try the Mac and Linux builds, which nobody has run
- [ ] **You:** [Steam](accounts.md#5-steam) account, fee, IDs and store page

## E. Mobile
- [x] Android and iOS builds carry our icon, splash screen and version
- [x] The release build installs and launches the app on an Android emulator and an iOS simulator
- [ ] **You:** test on real phones ([how](release-guide.md#2-get-a-build-and-test-it), with TalkBack). The app needs a server on mobile; decide who runs it first
- [ ] **You:** [Google Play](accounts.md#4-google-play) account, upload key, 12 testers for 14 days
- [ ] **You:** [Apple](accounts.md#3-apple-mac-signing-testflight-app-store) app record and API key, then TestFlight

## F. Consoles
- [x] Controller support (tried with a pretend controller; no real one)
- [x] [Console client core](console-client.md) in C++, which a console build would wrap
- [ ] **You:** [ID@Xbox](accounts.md#6-xbox) application and concept
- [ ] **You:** [PlayStation Partners](accounts.md#7-playstation) application
- The native console game itself waits on approval and private kits, so it is not counted.

## G. Guides and housekeeping
- [x] [Release guide](release-guide.md) from a fresh computer to published, and [account steps](accounts.md)
- [x] [Backlog](backlog.md) holds open work only
- [x] The welcome screen says replies come from an AI
- [x] [Which local model to use](providers.md), from a measured run
