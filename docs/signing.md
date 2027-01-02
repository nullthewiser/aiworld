# Signing and stores

Every step below is built into the `release` workflow and stays off until its secret or variable exists. Add them
under **Settings**, **Secrets and variables**, **Actions** on GitHub. Never put one in a file in the repository.
**None of these has been run with a real account yet.**

## What to add
| To get | You need | Secrets | Variables |
| --- | --- | --- | --- |
| Signed Windows installer (recommended) | [Azure Artifact Signing](accounts.md#1-windows-signing) | `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` | `AZURE_SIGNING_ENDPOINT`, `AZURE_SIGNING_ACCOUNT`, `AZURE_SIGNING_PROFILE`, `AZURE_SIGNING_PUBLISHER` |
| Signed Windows installer (alternative) | A code-signing certificate as a `.pfx` | `WINDOWS_CERTIFICATE` (base64), `WINDOWS_CERTIFICATE_PASSWORD` | |
| Signed, notarised Mac app | Apple Developer Program, a Developer ID Application certificate | `APPLE_CERTIFICATE` (base64 `.p12`), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_ID`, `APPLE_APP_PASSWORD`, `APPLE_TEAM_ID` | |
| Microsoft Store package | A Partner Center account and a reserved app name | | `STORE_IDENTITY`, `STORE_PUBLISHER`, `STORE_PUBLISHER_NAME` |
| Google Play bundle | A Play Console account and an upload key | `ANDROID_KEYSTORE` (base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` | |
| TestFlight and the App Store | An App Store Connect API key and the app record | `APPSTORE_KEY`, `APPSTORE_KEY_ID`, `APPSTORE_ISSUER_ID`, `APPLE_TEAM_ID` | |
| Steam | Steamworks, the app and depot IDs | `STEAM_USERNAME`, `STEAM_CONFIG_VDF` | `STEAM_APP_ID` |

To make base64 on Windows: `[Convert]::ToBase64String([IO.File]::ReadAllBytes('cert.pfx')) | Set-Clipboard`.

Many Windows certificates are now issued only on a hardware token. The `.pfx` route needs one that can be exported.

## Where the builds are
In the artifacts of a `release` run: `desktop-windows-latest` (`.exe`, and `.appx` for the store),
`desktop-macos-latest` (`.dmg`), `desktop-ubuntu-latest` (`.AppImage`, `.deb`), `android-release` (`.aab`) and
`xbox` (`.msix`). iOS uploads straight to App Store Connect on a version tag.

## Sending to a store
Uploading to Microsoft, Google and Apple's listings, writing the listing, age ratings and review are done in each
store's site. Use the text and pictures in the [launch kit](launch-kit.md). Steam and console steps are in
[platforms](platforms.md).
