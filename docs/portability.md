# Portability

Goal: reach as many devices as possible, consoles included, while writing each thing once.

## The idea
The server is in charge: characters, rules, economy, accounts and AI all live there. A client only draws the
world and sends what the player does. So a new device needs a new way to draw, not a new game.

```mermaid
flowchart TB
  server["Server: rules, accounts, economy, AI"]
  contract["Shared contract: API descriptions, content (glTF), translations"]
  web["Web client (Vue, Ionic, Three.js)"]
  native["Native client (Godot), not built"]
  server --> contract
  contract --> web
  contract --> native
  web --> browser[Browser]
  web --> desktop["Electron: Windows, macOS, Linux, Steam"]
  web --> mobile["Capacitor: Android, iOS"]
  web --> xbox["WebView2 shell: Xbox"]
  native --> ps5[PlayStation 5]
  native --> others["Xbox and Switch"]
```

[What Godot is and what adding it would change](godot.md). Performance limits of each choice are in
[client performance](client-performance.md).

## Why not one web view everywhere, with C++ adapters
- **PlayStation has no web view that a game can use.** The web browser ports for PS5 on GitHub are homebrew for
  modified consoles, which is not a route to a released game.
- You can embed a third-party HTML renderer through C++. [Ultralight](https://ultralig.ht/) lists Xbox, PS4, PS5
  and Switch; Coherent Gameface is a commercial alternative. These are made for menus and overlays. Ultralight's
  site does not mention WebGL, which our 3D scene needs, so assume it cannot draw the world until tested.
- We would then own the C++ layer for input, audio, saves, sign-in and certification on every console.

An embedded renderer is still worth a trial if we want to reuse the menus on a native client.

## Recommendation
1. Keep the web client for everything with a browser engine: web, desktop, Steam, mobile, Xbox (what exists now).
2. For PlayStation and Switch, build a thin native client in [Godot](https://godotengine.org/consoles/index.html).
   The Godot Foundation has announced free console porting tools for licensed developers, due during 2027 for
   PS5 and Xbox Series, with Switch being worked on. Check the state of these before starting. Nakama, our game
   server, has an official Godot client.
3. Start the Godot client only after manual testing of the MVP, and prove it on Windows first.

## What exists for consoles
A [C++ client core with a platform adapter and a C wrapper](console-client.md). It connects to the game; it does
not draw it.

## Rules that keep this cheap
- No game rules in a client. If a client needs to decide something, the server should.
- Clients are generated or use official SDKs from the shared API descriptions; no hand-written protocol code.
- Art and worlds are glTF and plain data, so every client loads the same files.
- Text comes from the shared translation files.

## Consoles need more than code
- Each maker must approve you as a developer before you get their tools.
- Their SDKs are under non-disclosure, so console-specific code must live in a **private** repository that
  depends on this public one. Never commit it here.
- Check that the licences of anything we ship (ours is PolyForm Noncommercial) and any renderer we embed allow a
  console store release, especially once money is involved.
- Each store has certification rules (accounts, parental controls, reporting, moderation).
