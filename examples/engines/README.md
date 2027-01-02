# Put characters in your own game

Any engine that can make web requests can show characters. Run the [bridge](../../adapters/README.md), give your
world a name and secret in `BRIDGE_WORLDS`, then:

| Start from | For |
| --- | --- |
| `adapter.py` | Anything; shows the whole contract in a few lines |
| `godot/creature_bridge.gd` | Godot 4 (not yet run in Godot) |
| [`apps/bridge/openapi.json`](../../apps/bridge/openapi.json) | Generate a client for Unity, Unreal and others with openapi-generator |
