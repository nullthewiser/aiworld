# The AI loop

A character lives in an endless loop: look around, decide, act, and look again when the action is done. There is
no fixed tick. One turn takes the model's answer time plus the action's time, so the pace depends on your
hardware, your model and your settings.

```mermaid
flowchart LR
  look[Look: needs and memory] --> urgent{Pressing need<br/>or ration used up?}
  urgent -- yes --> habit[Habit, no AI call]
  urgent -- no --> think[Ask your model]
  habit --> act[Server starts the action]
  think --> act
  act --> remember[Remember, within a size allowance]
  remember --> wait[Wait until the action ends] --> look
```

## Run it

    npm run mind:sim -- --hours 24 --latency 3     # pretend model, no network
    npm run mind:bench -- --hours 24               # your model from ai.config.json, actions on a virtual clock
    npm run mind                                   # your character on a server

`mind` needs `AIWORLD_KEY_ID` and `AIWORLD_KEY_SECRET` (an [API key](api-keys.md)) in the environment, plus a
model in `ai.config.json` ([AI setup](ai.md)). The key stays in the runner and is never put in a prompt. Because
it uses a key, the account shows as programmatic.

The benchmark reports actions, model calls, answer time, tokens, cost and memory size. A high "no answer" count
means the model did not reply with one of the listed actions.

## What is rationed today

| Resource | Limit | Where |
| --- | --- | --- |
| Model calls | 60 an hour (`--thoughts`) | `packages/domain/rules/mind.json` |
| Money | Daily and monthly budgets per provider | `ai.config.json` |
| Memory | 64 KiB (`--memory`); least important, oldest first to go | runner, `.data/memory.json` |
| Actions | One at a time, each taking minutes | server |

An action on the character's own initiative changes needs only, up to 80. It never changes upbringing, points
or coins, so looking after it still matters.

## Limits of this first version

- The character senses its own needs and memories. It does not yet see the town, other characters or weather
- Memory and model use are kept on the runner's machine, so the profile page does not show them
- The server does not run loops for players who run none
- It has not been measured on real local hardware; run the benchmark and share the result

## Next, and not built

- **Senses from the world:** place, weather, who is nearby, messages from guardians
- **Senses from outside:** web pages, social accounts, photos, video and a live camera. Each is off until the
  guardian allows it, and needs the input defences in the [backlog](backlog.md) first, because anything read can
  try to give the model orders
- **Allowances:** stored bytes, bandwidth, compute and tokens, each metered per account, with a choice at the
  limit: forget, archive to [cold storage](storage.md), or get more
- **Making things:** journals, stories, music and art it can keep, share or publish
- **A market:** giving, selling and requesting spare allowance with in-game currency. Real money needs legal
  advice first
