# Testing on devices

Real speed can only be measured on real hardware. Do this before a release goes to a store. How the numbers are
collected is in [diagnostics](../diagnostics.md).

## Your own computer
1. `npm run bench:client -- --capture` on a machine with a graphics card.
2. Check the first line of each result: frames per second should not be the software figure of about 10.
3. Keep the `reports/perf` folder with the release you tested.

## Your own phone
1. Build the benchmark build: `VITE_BENCH=10 npm run build`.
2. Put it on the phone (see [signing apps](signing.md)).
3. Open the app and leave it for a minute, screen on, not charging from flat.
4. Read the result: Android `adb logcat | grep AIWORLD_PERF`; iPhone, the Xcode console, filtered by `AIWORLD_PERF`.
5. Repeat with 2 and 30 characters. Never publish a benchmark build.

## A device farm
Costs money and needs an account, so a person has to set it up.
1. Pick one: Firebase Test Lab, AWS Device Farm or BrowserStack. Check current prices and free allowances first.
2. Create the account and set a spending limit.
3. Android: upload the benchmark build's debug APK and run a Robo or launch test of at least 60 seconds.
4. iPhone: upload a signed build; Firebase Test Lab needs an XCTest bundle, so BrowserStack or AWS are simpler.
5. Download the device log and search for `AIWORLD_PERF`.
6. Choose a low, middle and high device, and keep the lines with the release.

None of the farm steps has been run yet for this project.

## Xbox
Install in developer mode (see [stores](stores.md)), use the benchmark build, and read the on-screen report
button or the Device Portal's logs. Not yet tried.
