# Art a person has to fetch

Some free packs are only offered as downloads from the maker's site.

1. Download from [quaternius.com](https://quaternius.com/) (Universal Animation Library, animal and character packs)
   or [kenney.nl](https://kenney.nl/assets). Check the pack says CC0.
2. Export or pick the `.glb` files you want.
3. `npm run packs -- new <name>`, copy the files in, list them in `pack.json`, name the source in `LICENSE`.
4. If a model keeps its texture in a separate file: `npm run packs -- embed <path to .glb>` first.
5. `npm run packs -- index`, then send a pull request.
