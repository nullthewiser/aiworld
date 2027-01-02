# Platforms

How each platform gets our build, and what to do before sending it. Account setup, fees and rules for each store are
in [accounts](accounts.md); the steps to a first release are in the [release guide](release-guide.md).

```mermaid
flowchart LR
  tag["Version tag"] --> ci["release workflow"]
  ci --> dl["Direct download"]
  ci --> ms["Microsoft Store"]
  ci --> steam["Steam"]
  ci --> play["Google Play"]
  ci --> apple["TestFlight, App Store"]
  ci -. after approval .-> xbox["Xbox"]
```

## Before submitting anywhere
| Check | Desktop | Mobile | Xbox |
| --- | --- | --- | --- |
| World moves at the same speed on a fast screen and on battery saver | yes | yes | yes |
| Sharp picture, right size after rotating or resizing | yes | yes | yes |
| Twenty minutes of play without slowing down | yes | yes | yes |
| Controller can reach every control | if offered | | required |
| Runs on the weakest device you will claim to support | yes | yes | yes |

None of these has been checked on real hardware yet. See [client performance](client-performance.md).

## Web
The website and downloads are on GitHub Pages: [release guide, step 6](release-guide.md#6-turn-on-the-website). A
hosted game needs a server: [deploy](deploy.md).

## Steam
1. Join Steamworks, pay the per-app fee and note your App ID and depot ID.
2. On Windows: `npm ci && npm run dist`.
3. Put the IDs in `steam/app_build.vdf`. Check that `ContentRoot` matches the build output.
4. Or run the `release` workflow with `publish_steam` (secrets `STEAM_USERNAME`, `STEAM_CONFIG_VDF`; variable `STEAM_APP_ID`). It uploads only; set the build live in Steamworks.
   Manual upload: `steamcmd +login <builder-account> +run_app_build <full path to app_build.vdf> +quit`
5. For achievements or overlay, add `steamworks.js` in the Electron app (not wired yet).

## Xbox
Submit it as a **game**, not an app: apps get far less memory and graphics time
([limits](https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/system-resource-allocation)).

1. Register as a partner and apply to ID@Xbox (NDA, concept approval).
2. `apps/xbox` is a UWP WebView2 shell around the web build. On Windows with Visual Studio's UWP workload: `npm run build`, open `apps/xbox/Creature.Xbox.csproj`, and deploy to a console in Dev Mode.
   To publish: set the identity in `Package.appxmanifest` to the values from Partner Center, build with the `release` workflow and submit the package there.
3. Controllers work in the app: shoulder buttons change screen, the direction pad moves between controls, A presses
   and B goes back (tested with a simulated pad, not yet on a console). Typing still needs the console's keyboard.
   Keep SDK files in a private repo.

## PlayStation
1. Register with PlayStation Partners and submit a concept.
2. There is no supported route here for shipping this web build. Budget for a native port or a porting partner.
3. Keep all Sony SDK files and docs in a private repo.
4. Start from the [C++ client core](console-client.md).

## Mobile
- Android: `cd apps/web && npx cap add android && npm run sync && npx cap open android`
- iOS (Mac): the same with `ios`. Store releases need signing certificates.
