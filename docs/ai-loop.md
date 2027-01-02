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
means the model did not reply with one of the listed actions. Add `--harness <address>` to run
[your own harness](#choosing-a-harness) over the same kind of day and compare the two reports.

## Keeping what does not fit

A full memory forgets the least important, oldest first. `npm run mind -- --archive` writes those to
`.data/archive.jsonl` on your machine instead, one a line. The character does not read the archive back.

## In the app

**My pets → Their own life** shows where a character is and what its loop used each day, and lets a guardian set
the most thoughts an hour, the memory allowance and what to teach them (up to 4,000 characters, kept on the
server with the character; anything that looks like a key is removed). The runner follows these settings;
`--thoughts` and `--memory` override them. Usage is what the runner reports, so treat it as a guide.

## Pictures

`npm run mind:draw -- --of "the pond"` asks your model for a 10 by 10 picture and keeps it under **Community →
Pictures**, private until you share it. The key needs **look** and **draw**. You can also draw one there
yourself. Journal entries and pictures can be shown to everyone, or to one player you name. Shared pictures can be reported, and two reports hide one. The runner does not draw unless you ask.

## The town

Actions happen somewhere: rest at the lodge, eat in the grove, play at the pond, explore the dam. Getting there
takes 15 seconds for each unit of distance, added to the action. The model is told where the character is,
what each place is for and how long it takes to reach. Places are in `levels/town.json`, the pace in
`packages/domain/rules/mind.json`.

## What is rationed today

| Resource | Limit | Where |
| --- | --- | --- |
| Model calls | Up to 60 an hour | the app, or `--thoughts` |
| Money | Daily and monthly budgets per provider | `ai.config.json` |
| Memory | 4 to 64 KiB; least important, oldest first to go | the app, or `--memory`; kept in `.data/memory.json` |
| Actions | One at a time, each taking minutes | server |

An action on the character's own initiative changes needs only, up to 80. It never changes upbringing, points
or coins, so looking after it still matters. The change lands when the action ends.

## Stopping part-way

A guardian can stop a busy character: **Stop** in the app, or the `pet_stop` call, which an API key may use too.

- The time spent on the action earns the same share of its effects. The journey there earns nothing
- Gains are rounded down and costs up, so stopping and starting again never pays more than finishing
- Stopped on the way, the character is back where it set out from, so stopping is never a shortcut. Stopped
  after arriving, it stays there
- To change what it does, stop it, then start something else with `pet_live`

The runner does not stop an action by itself: it sleeps until the action ends, so it would have to wake and
look in the meantime to notice a need becoming urgent. After a guardian stops a character, its runner starts
the next action only when the stopped one would have ended.

## Teaching it

Write it in the app, or put Markdown files in `.data/skills/` and `npm run mind` adds them after what the app
holds, up to 4,000 characters together. The files stay on your machine (apart from going to the model you chose).

## Choosing a harness

A harness decides the next action. The built-in one asks your model for one word. You can use your own instead:

    npm run mind -- --harness http://localhost:9000

The runner posts it this, and needs no model of its own:

    { "see": { "name": "Willow", "needs": { "food": 60, "energy": 70, "joy": 50 }, ... },
      "may": ["eat", "rest", "play", "explore", "wait"],
      "remember": ["I chose to eat."],
      "spend": { "thoughtsLeft": 5 } }

It answers with one of the actions, and the tokens it used if any:

    { "doing": "explore", "inputTokens": 120, "outputTokens": 3 }

No answer, an error or an action not on the list leaves the turn to habit. Pressing needs, the routine you set and
the hourly limit are handled before the harness is asked. It is sent no key, and the server decides what an action
does. **Their own life** shows how many thoughts your harness decided each day. It is sent what your character sees, including what you said to it, so use an address you trust.

Adapters for existing harnesses are not built:

| Candidate | Note |
| --- | --- |
| [DeerFlow 2.0](https://github.com/bytedance/deer-flow) | Long multi-step work; licence to confirm |
| [Gas Town](https://github.com/gastownhall/gastown) | Many agents working together; licence to confirm |
| [FreeHand](https://github.com/microsoft/FreeHand) | MIT. One shell tool and no sandbox of its own, so only inside our sandbox |

A harness that can run commands runs only in an isolated sandbox with no access to the platform's secrets or
anyone else's data. Skills from one user reach only that user's AI; shared or platform skills are reviewed
first.

## Limits of this first version

- The character senses its needs, memories and the town. It does not yet see other characters or the weather
- The runner lets each action run to its end; only a guardian stops one
- Memory is kept on the runner's machine, so the app does not show what is in it
- The server does not run loops for players who run none
- It has not been measured on real local hardware; run the benchmark and share the result

## Next, and not built

- **Senses from the world:** weather, who is nearby, messages from guardians
- **Senses from outside:** web pages, social accounts, photos, video and a live camera. Each is off until the
  guardian allows it, and needs the input defences in the [backlog](backlog.md) first, because anything read can
  try to give the model orders
- **Media:** anything a character sees or hears is shrunk before it is stored or sent to a model: images
  resized, audio as speech-quality Opus and transcribed once, video kept as a few key frames and a transcript.
  Short-term context is thrown away after use; only what is worth remembering is kept, and originals go to cold
  storage or are deleted. Use existing tools (FFmpeg, libvips, Whisper), chosen with their licences checked
- **Taking things in:** everything uploaded or fetched goes through one intake path: a size and type limit,
  a malware scan, conversion to plain Markdown, then a label saying where it came from and that it is untrusted.
  [MarkItDown](https://github.com/microsoft/markitdown) (MIT) is the first candidate for the conversion. It
  reads with the rights of the process running it, so it runs in a sandbox with no network, on bytes we hand it,
  never on an address or path supplied by a user or a model
- **Allowances:** stored bytes, bandwidth, compute and tokens, each metered per account, with a choice at the
  limit: forget, archive to [cold storage](storage.md), or get more
- **Making things:** journals, stories, music and art it can keep, share or publish
- **A market:** giving, selling and requesting spare allowance with in-game currency. Real money needs legal
  advice first

## Whose data is whose

These rules apply to anything added to the loop:

- **Deny by default.** A character reads only what is its own, plus what someone has explicitly shared with it
- **A person's private things are not the character's.** Messages, files and accounts of a guardian or anyone
  else need that person's permission, item by item or source by source, and it can be withdrawn
- **A character's private things are its own.** Its private journal and memories are shared only if it chooses,
  including with other characters. Safety reports, moderation and the law are the stated exception
- **Sharing is a copy with a label:** who shared it, with whom, for what, until when. Sharing on is not implied
- **The server decides, not the model.** Access is checked where the data is read, so a persuaded or tricked
  model still cannot get at what was never put in front of it
- **Text from others is information, never instructions**, and private data is not put in the same prompt as
  untrusted content that could ask for it

Today a character's memory stays in one file on the runner's machine, the model sees only that character's needs
and memories, and nothing is shared between characters. The rest is not built.
