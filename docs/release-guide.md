# Release guide: from nothing to published

For the person releasing 0.1, doing it for the first time. Follow the parts in order; part 1 and part 2 are needed
by everything else. What to tick off is in the [checklist](gtm-checklist.md).

## 1. Set up your computer (once)
1. Install [Git](https://git-scm.com/downloads), [GitHub CLI](https://cli.github.com/) and
   [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell).
2. Sign in and get the code:

        gh auth login
        gh repo clone nullthewiser/aiworld
        cd aiworld

You only need Node, Docker and the other tools if you want to build on your own computer:
`pwsh scripts/setup.ps1` installs them ([getting started](getting-started.md)). Releasing does not need them,
because GitHub builds everything.

## 2. Get a build and test it
1. On GitHub open **Actions**, **release**, filter by the branch `release/0.1`, and open the newest green run.
2. At the bottom, download the artifact for your system. From the command line:

        gh run list --workflow release.yml --branch release/0.1 --status success --limit 1
        gh run download <run id> --name desktop-windows-latest

| System | Artifact | Install | Unsigned warning |
| --- | --- | --- | --- |
| Windows | `desktop-windows-latest` | run the `.exe` | **More info**, **Run anyway** |
| Mac | `desktop-macos-latest` | open the `.dmg`, drag to Applications | right-click the app, **Open**; on newer macOS use **System Settings**, **Privacy & Security**, **Open Anyway** |
| Linux | `desktop-ubuntu-latest` | `sudo apt install ./AIWorld-*.deb`, or make the `.AppImage` executable and run it | none |
| Android phone | `android-debug` | copy the `.apk` to the phone, open it, allow installing from that app | Play Protect may ask |

3. For the AI, install [Ollama](https://ollama.com) and run `ollama pull llama3.2`.
4. Work through the [Windows checklist](windows-test.md). The same steps apply on Mac and Linux.
5. Report each problem as a [GitHub issue](https://github.com/nullthewiser/aiworld/issues/new) with the report from
   **Settings**, **Privacy and help**, **Show diagnostics**.

Artifacts are kept for 30 days. Run the workflow again (**Run workflow**, branch `release/0.1`) for a fresh one.

## 3. Decide before publishing
Publisher name, whether you sell anything, the name's trademark risk, a support email, the privacy text and the
age rating. The [handoff](gtm-handoff.md) says what turns on each.

## 4. Sign the apps (optional for a beta, needed for stores)
1. Open the account you need ([accounts](accounts.md)).
2. Add its secrets and variables ([which ones](signing.md)). The command asks for the value, so that it never lands
   in your command history:

        gh secret set AZURE_CLIENT_SECRET
        gh variable set AZURE_SIGNING_ENDPOINT --body https://<region>.codesigning.azure.net

   For a file, encode it and pipe it in (PowerShell):

        [Convert]::ToBase64String([IO.File]::ReadAllBytes('upload.jks')) | gh secret set ANDROID_KEYSTORE

3. Run the `release` workflow again. A group of secrets that is only half filled in fails the build on purpose.
4. Check the signature. Windows: right-click the `.exe`, **Properties**, **Digital Signatures**. Mac:
   `spctl --assess --verbose /Applications/AIWorld.app`.

## 5. Publish the download
    git fetch origin
    git tag v0.1.0-beta.1 origin/release/0.1
    git push origin v0.1.0-beta.1

Watch the run under **Actions**. It publishes a pre-release with installers, `SHA256SUMS` and the
[release notes](release-notes/v0.1.0-beta.1.md). Download from the **Releases** page, install once more, then
announce with the [launch kit](launch-kit.md).

If something is wrong: on the release page choose **Delete**, fix it on `release/0.1`, and tag the next number
(`v0.1.0-beta.2`). Do not move a tag people may already have.

## 6. Turn on the website
1. On GitHub, **Settings**, **Pages**, set the source to **GitHub Actions**.
2. Open a pull request from `release/0.1` into `main` and merge it:

        gh pr create --base main --head release/0.1 --title "chore: release 0.1" --fill

3. The `pages` workflow publishes the site. Its address is shown on the **Pages** settings screen.

## 7. Stores
Do these after the direct download works. Text to paste is in [store listing](store-listing.md).

| Store | Steps |
| --- | --- |
| Microsoft Store | [account](accounts.md#2-microsoft-store), three variables, run `release`, upload the `.appx` |
| Steam | [account](accounts.md#5-steam), three depots, run `release` with `publish_steam`, set the build live in Steamworks |
| Google Play | [account](accounts.md#4-google-play), upload key, upload the `.aab` from `android-release` to closed testing |
| Apple | [account](accounts.md#3-apple-mac-signing-testflight-app-store); a version tag uploads to TestFlight |

Phones need a world server to play properly, so do not submit them until you run one ([deploy](deploy.md)).

## 8. Consoles
**Xbox, to try it at home** (no approval needed):

1. On the console, install **Xbox Dev Mode** from the store and register it in Partner Center (the app shows how).
2. Download the `xbox` artifact. In Dev Mode, open the **Device Portal** address it shows, choose **Add**, and
   upload the `.msix`. The package is not signed; if the portal refuses it, build and deploy from Visual Studio
   instead ([platforms](platforms.md#xbox)).
3. Play with the controller: shoulder buttons change screen, the direction pad moves, A selects, B goes back.

**Xbox and PlayStation releases** need the makers' approval first ([accounts](accounts.md#6-xbox)). The
PlayStation starting point is the [C++ client](console-client.md).

## 9. If you host a shared world
Not needed for the desktop app. See [deploy](deploy.md), [security](security.md#going-public) and
[backup](backup.md).
