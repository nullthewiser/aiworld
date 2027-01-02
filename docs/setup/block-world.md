# Block world

1. Install a [Luanti](https://www.luanti.org/downloads/) server and make a new world.
2. Copy `adapters/luanti/creature_bridge` into the world's `worldmods/` folder.
3. Pick two long random secrets. Start the bridge:
   `BRIDGE_WORLDS=luanti:<world secret> BRIDGE_ADMIN_TOKEN=<admin secret> npm start -w apps/bridge`
4. In `minetest.conf` set `secure.http_mods = creature_bridge`, `creature_bridge.url`, `creature_bridge.token`
   (the world secret) and, for the starter town, `creature_bridge.build_town = true`.
5. On the game server set `BRIDGE_URL` and `BRIDGE_TOKEN` (the admin secret).
6. In the game, turn on **Show in the block world** for a character.

## Listing the mod on ContentDB (optional, owner's decision)
[ContentDB](https://content.luanti.org/) is Luanti's mod store. The project's licence is non-commercial, so first
decide whether to release this one folder under an open licence such as MIT, and check ContentDB's current rules.
