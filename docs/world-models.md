# World models: can they join the game? (checked 2027-01-01)

A world model draws a playable or watchable scene from words or a picture. None of them keeps our game's state, so
none can replace the town or the block world. The server stays the authority; a generated scene is a view of it.

| Option | What it gives | Catch | Verdict |
| --- | --- | --- | --- |
| [Genie 4 in the Gemini API](https://blog.google/innovation-and-ai/technology/developers-tools/genie-4-in-gemini-api/) | 720p, 24 fps, sound, steered live, from text or a picture | cloud only; price, session length and countries not confirmed | optional extra, bring your own key, after costs are known |
| [Matrix-Game](https://github.com/SkyworkAI/Matrix-Game) | open weights, version 4.0 is Apache-2.0, runs on one RTX 5070 Ti or better | needs a strong PC; 864x480 | try as an optional local extra |
| [LingBot-World](https://github.com/robbyant/lingbot-world) 1.0 | Apache-2.0 | several GPUs, no longer maintained; 2.0 is non-commercial | no |
| [Marble](https://www.beri.net/article/amd-world-labs-acquisition-marble-world-api-continuity-world-model-hardware-lock-in) (World Labs) | exports meshes and splats we can load with three.js, about US$1.20 a world plus mesh export | being bought by AMD; the API's future is not stated | could make scenery ahead of time; do not depend on it |
| Tencent Hunyuan world models | open weights | [custom licence](https://southwardtech.com/chinese-open-source-world-models/), not valid in the EU, UK or South Korea | avoid |

## What is built
`scene()` in `packages/domain` describes the current moment (season, place, character, companions) in words, with no
player-typed text. The app shows it and can copy it. Any generator can take it later.

## Before any generator is connected
- Confirm price, limits, Canadian availability, age rules and terms from the provider.
- Opt in per player, with their own key or a spend limit; never in default tests.
- Label generated scenes, and do not present them as what happened in the game.
