# Build the world

Two places to play, and two ways to add to them. Characters and progress are meant to travel; buildings stay in
the world where they were made.

## Is there enough to start from?
| World | Engine and content today | What we still have to make |
| --- | --- | --- |
| Town (browser, phone, desktop) | [Three.js](https://threejs.org/) and our own small scene: four places from `levels/town.json` | a real town: buildings and scenery from ready-made packs, paths, more places |
| Block world ([Luanti](https://www.luanti.org/)) | mature engine, terrain generator, many games and mods | linking the adapter to accounts and AI; the starter town is in [the adapter](https://github.com/nullthewiser/aiworld/blob/develop/adapters/README.md) |

Neither world has to be modelled from nothing. Both need the same places to exist (grove, lodge, pond, dam), so a
character knows its way around in either.

## Content to start from
Check each item's licence before adding it. Keep share-alike content in its own pack, with its licence beside it.

| Source | What | Licence |
| --- | --- | --- |
| [Kenney](https://kenney.nl/), [Quaternius](https://quaternius.com/), [KayKit](https://kaylousberg.itch.io/) | low-poly buildings, roads, nature, characters for the Town | CC0 for the free packs |
| [ContentDB](https://content.luanti.org/) | Luanti games, mods and building sets | varies, shown per package |
| [luanti-towns](https://github.com/tbook/luanti-towns) | generates medieval towns in VoxeLibre; young project, overwrites the site it builds on | GPL-3.0 code, CC BY-SA 4.0 buildings |
| [Arnis](https://github.com/louis-e/arnis) | turns a real place from OpenStreetMap into a Luanti world | Apache-2.0 tool; map data has its own terms |

## Add a ready-made model
1. Put the `.glb`, or the `.gltf` with its `.bin` and textures, in `apps/web/public/models/`, with its source and
   licence in a `LICENSE` file there.
2. In `levels/town.json`, add `"model": "house.glb"` to a place, or add to a `scenery` list:
   `{ "model": "tree.glb", "x": 3, "z": -2, "turn": 90, "size": 1 }`.

No code changes. A model that is missing or broken leaves the plain shape in place.

## Give a species a body
Add the model to `apps/web/public/models/` and a line to `apps/web/src/characters.json`:
`"fox": { "model": "fox.glb", "size": 1, "idle": "Idle", "walk": "Walk" }`. The last two are the names of animations
inside the file. A species with no line is shown as a ball.

## Editors
| Tool | Use it for |
| --- | --- |
| [WorldEdit](https://content.luanti.org/packages/sfan5/worldedit/) | building and copying structures inside Luanti |
| [Blockbench](https://www.blockbench.net/) | low-poly and block models |
| [Goxel](https://goxel.xyz/) | voxel models |

## Contribute a place
Change `levels/town.json` or add a model or building under a licence above, then open a pull request. The
`world-building` skill in `.claude/skills/` walks an AI assistant through it.
