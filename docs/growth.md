# Growth, personality and creatures (0.2)

What is built on `ai/0.2`, which open-source parts it uses, and what is left. It is not in a release yet.

## What a player gets
- A character comes across in a way that follows its nature and upbringing, and says so when it talks.
- Left to itself it does what it leans towards, with or without an AI model.
- Grown characters take a form earned by how they were raised, and their changes over time are listed.
- Seasons, and places that run low and recover by themselves.
- Wild creatures to befriend, up to three companions who help and walk with their character.
- Two grown characters of yours can have young, who inherit from both.
- Where a character spends its time gives it a favourite place, which can shape its form, and
  it gets more from places it knows well.
- A school, workshop and library with opening hours: lessons build skills that raise job pay.

## Where the rules are
All numbers are data in `packages/domain/rules`: `personality.json`, `behaviour.json` (the behaviour tree) and
`learning.json` (places and skills), `src/patterns.ts` (what is removed from model replies) and
`growth.json` (forms, seasons, places, creatures, companions and young).

## Open-source parts
| Part | Licence | Does |
| --- | --- | --- |
| [mistreevous](https://github.com/nikkorn/mistreevous) | MIT | behaviour tree for what a character does unprompted |
| [recast-navigation](https://github.com/isaac-mason/recast-navigation-js) | MIT | ways around buildings in the town |
| [simplex-noise](https://github.com/jwagner/simplex-noise.js) | MIT | places running low and recovering |
| [pure-rand](https://github.com/dubzzz/pure-rand) | MIT | chance that cannot be rerolled |
| [three.js](https://threejs.org), [Rapier](https://rapier.rs) | MIT, Apache-2.0 | the town and movement |
| KayKit City Builder Bits and characters, three.js RobotExpressive | CC0 | models |

Considered for the block world: [mobs_redo](https://github.com/sys4-fr/mobs_redo). Its code is MIT; its textures and
sounds have their own terms and need checking one by one before any are shipped.

## Left to do
- Companions and wild creatures in the Luanti world, and models for them in the town (they are plain shapes).
- Places that develop with use, which needs shared world state.
- Screen and browser tests for the growth panel and the town paths; mutation tests for the new rules.
- Translations checked by a native speaker.

## Paths and abilities

A character can take a path (warden, mender, tinker, sparkcaller) or stay with a normal life. Abilities cost energy,
need rest between uses and unlock by practice. Paths are data in `packages/domain/rules/abilities.json`.

## Daily life

Guardians set pocket money, a daily spending limit, routines, things that are not allowed (and how much the character
is told), a preferred name, pronouns and a voice. Characters show a mood, invented festivals pass through the year, and
an optional questionnaire of public-domain [IPIP](https://ipip.ori.org/) items suggests starting traits.
