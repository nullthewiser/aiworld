# World adapters

Both speak the [bridge contract](../apps/bridge/openapi.json), generated from code with `npm run openapi -w apps/bridge`.

## Run the bridge
    BRIDGE_WORLDS=luanti:<secret> BRIDGE_ADMIN_TOKEN=<secret> npm start -w apps/bridge

## Luanti
Copy `luanti/creature_bridge` into the world's `worldmods/` folder, then add to `minetest.conf`:

    secure.http_mods = creature_bridge
    creature_bridge.url = http://127.0.0.1:8095
    creature_bridge.token = <the luanti secret>
    creature_bridge.place_square = 0,10,0

### Starter town
Add `creature_bridge.build_town = true` to get the same four places as the 3D Town, with its roads. It replaces
whatever stands in a 31 by 31 area, up to 7 blocks high, so use a new world or move it with
`creature_bridge.town_origin = x,y,z`. It is built once per world and does not need the bridge. A flat or empty map
(`mg_name = singlenode`) suits it best. After changing `levels/town.json`, copy it into `luanti/creature_bridge/`.

Tested with Luanti (Minetest) server 5.6.1: building the town, showing a character and speaking. Not tested: player join and leave, newer versions, Windows.

## Show your characters in it
On a server with the bridge running, set `BRIDGE_URL` and `BRIDGE_TOKEN` (the bridge's admin token) in the game
server's environment, and `BRIDGE_WORLD` if the world is not called `luanti`. Then turn on **Show in the block
world** for a character: what they do and say appears there. The desktop app's local mode does not send this yet.

## Hyperfy
Not written yet. See [the decision](../docs/adr/0003-world-adapters.md).
