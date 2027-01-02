# Make things for the world

You do not need to write code. Pick what you like doing.

| You want to | Use | Then |
| --- | --- | --- |
| Lay out a town | The game's own editor ("Build or swap the town") or [Tiled](https://www.mapeditor.org/) | Load the file in the game, or send it in |
| Make 3D models | [Blockbench](https://www.blockbench.net/) or [Blender](https://www.blender.org/); export `.glb` | Put them in a pack |
| Find ready-made art | [KayKit](https://github.com/KayKit-Game-Assets), [Kenney](https://kenney.nl/), [Quaternius](https://quaternius.com/) | Check the licence, put it in a pack |
| Make textures | Any paint program; [ambientCG](https://ambientcg.com/) and [Poly Haven](https://polyhaven.com/) have free ones | Put them in a pack |
| Add to the block world | [Luanti](https://www.luanti.org/) mods | Use the mod's calls below |
| Bring characters into another game | Godot, Unity, Unreal or anything else | Start from `examples/engines` in the repository |

**Character bodies.** A pack can offer its models as bodies for characters. Add `"characters"` to `pack.json`, each with
a `model` from `models`, a `size` (0.1 to 5), a `title` in English, French and Spanish, and the names of the model's
standing (`idle`) and walking (`walk`) animations. Blockbench and Blender both export animated `.glb` files.

## Towns in Tiled

1. In the game, open "Build or swap the town" and choose "Download for the Tiled map editor".
2. Open `town.tmj` in Tiled. One tile is one step and the middle of the map is the middle of the town.
3. Move, copy or delete the objects. Keep one each of the places grove, lodge, pond and dam.
4. A prop's name is its model file. `turn` and `size` are custom properties. A map property `ground` names a texture.
5. Save as JSON and load it in the game.

## Packs

A pack is a folder of your models and textures.

    npm run packs -- new my-pack      # makes apps/web/public/models/packs/my-pack
    npm run packs -- index            # checks it and lists it for the game
    npm run packs                     # checks every pack

- Models: one `.glb` each with textures inside, standing on the origin, about one unit per step, under 2 MB.
- Textures: `.png` or `.jpg`, tileable. Keep ground textures pale, because the weather tints them.
- Licence: CC0, CC BY 4.0, CC BY-SA 4.0 or MIT, and only work you may share. No "non-commercial" or "no derivatives".
- In a town file a model is `packs/my-pack/thing.glb`. The starter pack has a signpost, campfire, fence and cobbles.

## Add a path

A pack can add up to three paths, each with up to four abilities, in `pack.json`:

    "paths": [{ "id": "lamplighter", "title": ["Lamplighter", "Allumeur de réverbères", "Farolero"], "abilities": [
      { "name": "kindle", "title": ["Light a lamp", "Allumer une lampe", "Encender un farol"], "rank": 0, "energy": 8, "hours": 3, "needs": { "joy": 8 } } ] }]

Titles are in English, French and Spanish. Names must be new. An ability costs 8 to 40 energy, rests 2 to 24 hours and
adds at most 30 to food, energy or joy. It cannot make coins or affect other people. Then run `npm run packs -- index`.

## Send it in

Open a pull request with your pack folder, or [open an issue](https://github.com/nullthewiser/aiworld/issues/new?template=content.yml)
and attach the files.

## Block world mods

Add `creature_bridge` to your mod's `optional_depends`:

    creature_bridge.register_place("pond", { x = 0, y = 10, z = 0 })
    creature_bridge.register_on_show(function(id, name, pos) end)
    creature_bridge.register_on_say(function(id, name, text) end)

## News in your chat

In Settings, paste a Discord or Slack webhook address to get your characters' news there. Only those two services are
accepted. This needs a game server; the desktop app's local mode does not post.
