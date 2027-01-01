# Changing the rules

All game numbers and policies are data in `packages/domain/rules/`. The code is an engine that reads them.

| File | Holds |
| --- | --- |
| `game.json` | life stages, species, lifespan, decay, family limits, actions, items, jobs, points, achievements, social effects |
| `policies.json` | privacy levels (first level is the default) and who may see, visit, gesture or meet, as [JsonLogic](https://jsonlogic.com) |
| `world.json` | languages, temperature units by region, weather to scene |

Edit, then run `npm test -w packages/domain` (checks each file against its schema) and `npm run backend` (rebuilds and loads it). VS Code completes and checks the JSON from the schema.

## Examples
- A new job: add an entry under `jobs`.
- A new gesture: `social.gestures.cheer = { "nurture": { "confidence": 1 } }`.
- Let friends-of-visits also send gestures: edit `allow.gesture`.
- Foggy weather: add a rule to `weather` above `clear`; the first match wins.

## Still code, not data
New kinds of behaviour, new trait or need names, the 7-day scoring formula and the custody consent steps. Changes need a rebuild; there is no live admin override.
