# Diagnostics and benchmarking

How to measure the town on a browser, desktop app or phone, and where the numbers and logs go.

```mermaid
flowchart LR
  G[Town and screens] -- recording on --> R[Report to download]
  G -- OTLP, every 10 s --> S{Who serves the page?}
  S -- desktop app --> F[performance.jsonl on your computer]
  S -- hosted game --> W[Gateway: signed in, size and rate limited]
  F -- only if named --> C[OpenTelemetry collector]
  W --> C
  C --> J[reports/perf/telemetry.jsonl]
  C -- only if named --> M[Your monitoring service]
  B[npm run bench:client] --> A[Numbers, screenshot, HAR, console, trace, CPU profile]
```

## Switches

| Switch | What it does |
| --- | --- |
| Settings, Performance | Records on this device until switched off, and shows a button to download the report |
| `?perf` on the address | Records for this visit |
| `?bench=10&seconds=30` | Fills the town with 10 made-up characters (at most 200) for 30 seconds (at most 600) |
| `?log=debug` (or `info`, `warn`, `error`) | How much the screens log |
| `VITE_BENCH=10 npm run build` | A build that benchmarks itself when opened, for devices where you cannot type an address |

## What is measured

Each drawn picture: time since the last one, time moving things, time drawing, draw calls, triangles, geometries
and textures. The report adds percentiles, pictures slower than 30 a second, time to the first picture, and the
machine: browser, processor count, memory where the browser says, screen size and graphics chip.

## Run a benchmark

```sh
npm run bench:client                                  # 2, 10 and 30 characters, on the demo server
npm run bench:client -- --capture                     # also the files below
npm run bench:client -- --slow 4                      # processor four times slower
npm run bench:client -- --url https://your.game       # a running game
```

Results go to `reports/perf`, which is not committed. `--capture` adds for each run:

| File | Open it with |
| --- | --- |
| `.png` | any image viewer |
| `.console.log` | any editor: messages, page errors, failed requests |
| `.har` | browser developer tools, Network, import. Addresses and timings only: no headers, bodies or queries |
| `.trace.zip` | `npx playwright show-trace <file>` |
| `.cpuprofile` | developer tools, Performance, load profile |

Screenshots and traces show what was on screen. Check them before sharing.

Without a graphics chip (a build machine, a container) the browser draws in software. Draw calls and triangles are
still right; times and frames per second say nothing about a real device. `--slow` slows only the processor.

## Desktop app and phones

Start the thing with remote debugging, then point the benchmark at it:

```sh
npm run bench:client -- --cdp http://127.0.0.1:9222 --capture
```

| Target | Before that command |
| --- | --- |
| Desktop app | Start it with `--remote-debugging-port=9222` |
| Chrome on Android | `adb forward tcp:9222 localabstract:chrome_devtools_remote` |
| Android app (debug build) | `adb shell cat /proc/net/unix`, find `webview_devtools_remote_<number>`, then forward to that name |
| iPhone, iPad, Xbox | No remote debugging of this kind: use a benchmark build |

This has been tried against a running Chromium only, not yet against the desktop app or a phone. For deeper
profiling use the platform's own tools: Android Studio profiler, Xcode Instruments, Windows Performance Recorder
or PIX. Device farms and real machines: see [testing on devices](setup/devices.md).

## Collect with OpenTelemetry

```sh
npm run perf:collector                                                # needs Docker
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 npm run desktop     # then play with recording on
```

The collector writes `reports/perf/telemetry.jsonl`. To send on to a monitoring service as well, set
`PERF_REMOTE_ENDPOINT` to its OTLP address before starting the collector.

- **Desktop app:** batches are kept in `performance.jsonl` in the game's data folder (5 MB, and the one before),
  named in the diagnostics text for bug reports. Nothing leaves the computer unless a collector is named.
- **Hosted game:** the gateway takes batches only from a signed-in player, up to 256 KB, within the player's rate
  limit, and passes them to `ClientTelemetry:Endpoint`, or `OTEL_EXPORTER_OTLP_ENDPOINT`. With neither, they are dropped.
- **Demo server and packaged phone and console apps:** nothing takes the batches. Use the downloaded report or the
  `AIWORLD_PERF` line in the device log.

## Logs without noise

| Rule | Detail |
| --- | --- |
| Quiet by default | Screens log warnings and errors; recording raises it to information |
| Repeats counted | The same message again adds to a count, not a line |
| Short | One line, at most 300 characters, with known secret patterns removed |
| Named | Each entry has an event name, level, time and screen |
| Bounded | The last 200 are kept in memory |
| Server | `LOG_LEVEL`, `LOG_LEVEL_DOTNET`; request logging is `LOG_LEVEL_REQUESTS`, warnings only |

Each browser batch carries the service name, a random session number and the device details. It does not carry a
name, friend code or anything typed, though an error message could quote something: treat the files as private.

## Crashes and traces in the desktop app

A crash leaves a dump in the folder named near the top of the log file. Nothing is uploaded. To record what the app
does, start it with `AIWORLD_TRACE=30` (seconds, 300 at most): `trace.json` appears in the game's data folder. Open it
in `chrome://tracing` or [Perfetto](https://ui.perfetto.dev). A trace can hold addresses and text from the screen, so
check it before sharing.

## Following one call
Each call a screen makes through the gateway carries its own id (`X-Correlation-ID`). The gateway, identity service and
game server put that id on their log lines, and the screen notes it when the call fails (`call.failed`,
`call.unreachable`), so search all the logs for it. Game server lines carry ids only, never names or what was sent:
refusals are warnings, faults in the code are errors. A development connection straight to the game server sends no id.

## Not done yet
Device farm runs from the pipeline, batches from packaged phone and console apps, and agreed frame rate targets. See the [backlog](backlog.md).
