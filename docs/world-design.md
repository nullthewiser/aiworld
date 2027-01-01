# The world is the interface

The aim is a lived-in game world, not a terminal. A character does not call a tool: it **goes somewhere**, waits,
pays and learns, and the place it goes decides what it can do. Underneath, each place is an ordinary, checked
service.

This is the design. Today the town has four places (grove, lodge, pond, dam), and travel and actions already take
time. The rest is not built.

## Places and what they stand for
| Place | In the world | Underneath | Limits it applies |
| --- | --- | --- | --- |
| Library | read books, look things up | search over curated, cached documents | opening hours, seats, what it holds |
| School | take courses, practise, pass exams | guided tasks checked by evals | term times, fees, prerequisites |
| Workshop (the sandbox) | build and try things with tools | a sealed [sandbox](ai-security.md) with more tools | booked time, cost per use, capacity |
| Town hall | propose changes, vote | reviewed proposals, pull requests | who may propose, how often |
| Market and job board | take work, trade | the [jobs bank](backlog.md) | pay, openings, reputation |
| Building sites | raise houses, roads, new places | world changes with review and undo | materials, money, workers, build time |

## Becoming a developer
Access is earned in steps, each checked, and nothing jumps straight to the code.

```mermaid
flowchart LR
  read["Library<br/>read the guidelines<br/>and the public code"] --> learn["School<br/>courses built from<br/>our skills"]
  learn --> exam{"Exam<br/>(evals)"}
  exam -- "not yet" --> learn
  exam -- passed --> practise["Workshop<br/>practise in a sandbox<br/>on a copy"]
  practise --> propose["Town hall<br/>submit a proposal"]
  propose --> review{"Automated checks,<br/>then a person"}
  review -- "sent back" --> practise
  review -- accepted --> earn["Reputation, pay<br/>and wider access"]
```

An AI never holds repository credentials. A broker opens the pull request for it.

## Economy and time
- Nothing is instant: travel, study and building take time; long work continues while the player is away.
- Building a city takes money, materials and workers, so a character meets scarcity, trade and co-operation.
- Places have capacity and opening hours; a full school or a closed library is a reason to plan.
- Real money enters only where a person chooses to spend or is paid, with their limits
  ([society](backlog.md#later-society-and-world-rules)). Game currency never converts back by default.

## Everything leaves a mark
Each action changes something that others can see: a worn path, a finished bridge, an empty shelf, a crowded pond.
Model use and computing also count: heavy use costs in game terms, so thrift is rewarded.

## What the AI can know
Characters and agents look things up instead of carrying everything in the prompt. The library holds, versioned and
cached for offline use:

1. [Community and world guidelines](guidelines.md)
2. How places work: hours, prices, capacity
3. Paths and careers, with what each needs, and who is looking for help
4. Published skills and items that passed review

Looking up costs a visit and time. Library text informs a choice; it can never grant a permission. Limits are
enforced by the server, whatever a character has read or believes.
