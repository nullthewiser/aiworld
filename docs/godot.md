# Godot: what it is and what it would mean

[Godot](https://godotengine.org/) is a free, MIT-licensed game engine. It makes native programs for Windows, macOS,
Linux, Android, iOS and the web. Nothing here is built yet; it is planned for after 0.1.

## Two ways to use it
```mermaid
flowchart TB
  server["Our server: rules, accounts, economy, AI"]
  web["Web client (Vue, Ionic, three.js)<br>stays"]
  bridge["World bridge"]
  luanti["Luanti adapter (voxel)<br>built"]
  godotw["Godot world adapter<br>planned"]
  godotc["Godot client for consoles<br>later"]
  server --> web
  server --> bridge
  bridge --> luanti
  bridge --> godotw
  server -.-> godotc
```

| | World adapter (planned first) | Client (later, for consoles) |
| --- | --- | --- |
| What it is | Another world characters can live in, like Luanti | Another way to play the whole game |
| Talks to | The [world bridge](https://github.com/nullthewiser/aiworld/blob/develop/adapters/README.md) | The game server, through Nakama's Godot library |
| We write | A scene and a script that follow the bridge contract | Sign-in, screens, input, the world |
| Size of work | Medium | Large |

## What it changes in our solution
- **Stays:** the server, rules, AI providers, desktop app, web and mobile clients, three.js, Rapier, Luanti.
- **Added:** an `adapters/godot` folder, and its own tests and build.
- **Shared, not rewritten:** rules (on the server), the bridge contract, `levels/town.json`, glTF models and
  translations. A small sample script is already in `examples/engines/godot`.
- **Written twice:** how things look and move. Godot uses its own scene and physics, not three.js and Rapier.

## Voxels
[Voxel Tools](https://voxel-tools.readthedocs.io/en/latest/getting_the_module/) is the Godot voxel library to use.

| Edition | Runs on | Catch |
| --- | --- | --- |
| Add-on (GDExtension), official Godot 4.4.1 or later | Windows, Linux, macOS, Android, iOS | No web build; less tested |
| Module | Where Godot runs with threads, web included | We would build Godot ourselves |

It does not read Luanti worlds. Sharing a block world between the two needs a converter or a shared generator.

## Limits
- A Godot web build does not make the web faster: it still uses WebGL, and downloads an engine first.
- [Console porting tools](https://godotengine.org/consoles/index.html) are expected sometime in 2027. Every console
  maker still has to approve us, and their code stays in a private repository.
