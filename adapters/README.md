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

Tested with Luanti (Minetest) server 5.6.1: showing a character and speaking. Not tested: player join and leave, newer versions, Windows.

## Hyperfy
Not written yet. See [the decision](../docs/adr/0003-world-adapters.md).
