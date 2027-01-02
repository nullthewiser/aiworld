# Console and native client (C++)

`clients/cpp` is the start of a client for places a web view cannot go, PlayStation first. The server keeps every
rule; this only signs in, asks and shows what came back.

| Part | Where | What it is |
| --- | --- | --- |
| Platform adapter | `include/aiworld/platform.hpp` | The one thing a platform must provide: HTTPS POST |
| Core | `include/aiworld/client.hpp`, `src/client.cpp` | Sign in, read your characters, care, talk, call any server function |
| C wrapper | `include/aiworld/c_api.h` | The same through plain C, for engines and other languages |
| PC adapter and example | `host/curl_http.cpp` | The adapter written with libcurl |

## Build and run
You need CMake 3.24 or newer, a C++17 compiler and libcurl (`sudo apt-get install libcurl4-openssl-dev`).

    cmake -S clients/cpp -B build/cpp
    cmake --build build/cpp
    ctest --test-dir build/cpp --output-on-failure

Against a running server, with an [API key](api-keys.md) from **Settings**:

    AIWORLD_KEY_ID=... AIWORLD_KEY_SECRET=... build/cpp/aiworld-console https://your.server

On Windows without libcurl, add `-DAIWORLD_HOST=OFF` to build the core alone.

## What is tested
- Every line of the core and the C wrapper, with gcc; the core is also built and tested with Microsoft's compiler
- The libcurl adapter against a stand-in server
- The example against the real stack, signing in with a real API key (the `stack` job)

## Adding a console
1. Get developer access from the console maker.
2. In a **private** repository, write a class that implements `aiworld::Http` with their networking library, and
   link it with this library. Their SDK and anything built on it must never be committed here.
3. Draw the game in your engine of choice and call the client or the C wrapper.

## Not done
- **No drawing, sound or controller input.** This is the connection to the game, not a game you can play.
- **Players cannot sign in on a console yet.** An API key is for your own testing; a release needs a sign-in that
  shows a code to enter on a phone, which the server does not offer.
- An API key can do only the everyday things in [API keys](api-keys.md); it cannot create a character.
- Never compiled with a console SDK.
