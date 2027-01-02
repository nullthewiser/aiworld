# Setting up accounts, the first time

Start with the [release guide](release-guide.md). Step by step for each account the [go-to-market checklist](gtm-checklist.md) needs. Fees and rules were checked on
2027-01-01; each site may have changed since. Turn on two-factor sign-in for every account, and keep recovery codes
somewhere safe. Secrets go only into GitHub under **Settings**, **Secrets and variables**, **Actions**
(names in [signing](signing.md)), never into a file in this repository.

## 1. Windows signing
**Azure Artifact Signing**, about US$10 a month. Open to individuals in Canada and the USA, and to organisations in
Canada, the USA, the EU and the UK
([Microsoft's options page](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)).
Validation takes a few business days, so start it first.

1. Create an Azure subscription at <https://portal.azure.com> with a payment card.
2. Search **Artifact Signing**, create a signing account (pick a region) and note its name and endpoint URL.
3. In it, open **Identity validation**, choose **Public**, and send your ID. Wait for approval.
4. Create a **certificate profile** of type Public Trust. Note its name and the publisher name it shows.
5. In **Microsoft Entra ID**, **App registrations**, make a new registration. Note the tenant ID and client ID, and
   create a client secret.
6. On the signing account, **Access control**, give that registration the certificate profile signer role.
7. Add the three secrets and four variables listed in [signing](signing.md).

Signing removes the "unknown publisher" warning. Windows SmartScreen may still warn until the app has been
downloaded enough to build a reputation, and an expensive EV certificate no longer skips that.

## 2. Microsoft Store
Free for individuals, with an ID and selfie check
([announcement](https://blogs.windows.com/windowsdeveloper/2025/09/10/free-developer-registration-for-individual-developers-on-microsoft-store/)).
The Store signs the package itself.

1. Register at <https://storedeveloper.microsoft.com> with a personal Microsoft account.
2. In Partner Center, reserve the app name.
3. Open **Product identity** and copy the three values into the variables `STORE_IDENTITY`, `STORE_PUBLISHER` and
   `STORE_PUBLISHER_NAME`.
4. Run the `release` workflow, download `desktop-windows-latest`, and upload the `.appx` in a new submission.
5. Fill in the listing from the [launch kit](launch-kit.md), the privacy policy link and the age rating
   questionnaire. Say that the app shows AI-generated text.

## 3. Apple (Mac signing, TestFlight, App Store)
US$99 a year ([enrolment](https://developer.apple.com/help/account/membership/program-enrollment/)). As an individual
your legal name is shown as the seller. A company needs a D-U-N-S number, which is free but takes longer. Some steps
need a Mac.

1. Create an Apple Account with two-factor sign-in, then enrol.
2. **Mac:** in **Certificates**, create a **Developer ID Application** certificate. Export it from Keychain Access as
   a `.p12`. At <https://account.apple.com> create an app-specific password. Add the five `APPLE_` secrets.
3. **iPhone and iPad:** in **Identifiers**, register `io.github.nullthewiser.aiworld`. In App Store Connect, create the
   app record, then under **Users and Access**, **Integrations**, make an API key and download the `.p8` once.
   Add the `APPSTORE_` secrets.
4. Push a version tag. The build appears in TestFlight. Test it on a real device before submitting.

## 4. Google Play
US$25 once. A **personal** account made after 13 November 2023 must run a closed test with at least 12 testers for 14
days in a row before it can publish
([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)). Start early.

1. Register at <https://play.google.com/console> and complete identity checks.
2. Make an upload key once, and keep the file and password backed up:
   `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000`
3. Add `ANDROID_KEYSTORE` (the file in base64), `ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_ALIAS`.
4. Run the `release` workflow and upload the `.aab` from `android-release` to a **closed testing** track.
5. Invite the testers, wait, then apply for production access.

## 5. Steam
US$100 for each app, returned after US$1,000 of Steam revenue
([Valve's fee page](https://partner.steamgames.com/doc/gettingstarted/appfee)).

1. Sign up at <https://partner.steamgames.com>, complete the identity, bank and tax forms, and pay the fee.
2. Create three depots, numbered app ID + 1 (Windows), + 2 (Linux) and + 3 (macOS), and set each one's system and
   launch program in Steamworks. `steam/app_build.vdf` is only for uploading Windows by hand.
3. Make a separate builder account with only upload rights. Add `STEAM_USERNAME`, `STEAM_CONFIG_VDF` and the variable
   `STEAM_APP_ID`.
4. Run `release` with `publish_steam` ticked, then set the build live in Steamworks.
5. Publish the store page early and read Steam's current review and waiting rules in Steamworks. Declare the use of
   AI-generated content on the form.

## 6. Xbox
Through [ID@Xbox](https://devdocs.xbox.com/home/onboarding). Needs a registered business number and an approved game
concept; concept review is typically 10 to 15 business days.

1. Make a new personal Microsoft account for Xbox and register as a partner. Sign the NDA.
2. Apply to ID@Xbox with the concept text from the [launch kit](launch-kit.md).
3. After approval, sign the licensing agreements and set the Partner Center identity in `apps/xbox/Package.appxmanifest`.
4. Test the `.msix` on a console in Developer Mode ([release guide](release-guide.md#8-consoles)). Controller support is
   built but has not been tried on a console, which certification will check.

## 7. PlayStation
Register at [PlayStation Partners](https://register.playstation.net/). The requirements are shown during
registration; expect to need a registered business. The SDK and dev kits come only after approval, under
non-disclosure, and console code must then live in a **private** repository. There is no PlayStation build today:
see [portability](portability.md).

## Business basics to settle first
- **Who is the publisher?** Yourself or a company. It is shown in every store and is awkward to change.
- **A support email address**, which every store asks for.
- **A privacy policy web address:** turn on GitHub Pages so the [legal page](legal.md) is public.
- **Tax and bank details** wherever money or donations are involved. Ask an accountant.
