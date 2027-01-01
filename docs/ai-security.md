# AI security and design

## Do you need a sandbox?
**Not for what exists today.** Every model call is text in, text out. The model has no tools, cannot run code, and
cannot read files or open addresses. The character loop takes **one word** from the reply and accepts it only if it
is on the list of game actions; anything else is ignored and habit takes over.

**You will need one** as soon as an AI can use tools, run a skill that contains code, browse, or write a pull
request. The design for that is below. It is not built.

## How AI runs today
```mermaid
flowchart LR
  subgraph You["Player's computer"]
    runner["Loop runner<br/>npm run mind"]
    local["Local model<br/>(Ollama)"]
    skills[".data/skills<br/>player's notes"]
    skills --> runner
    runner <--> local
  end
  subgraph Platform["Our server"]
    edge["Gateway<br/>sign-in, rate limit"]
    game["Game server<br/>rules decide what happens"]
    vault[("Players' provider keys<br/>encrypted")]
    game --- vault
    edge --> game
  end
  hosted["Hosted provider<br/>(player's or ours, API key)"]
  runner -- "game API key" --> edge
  runner -. "player's own provider key" .-> hosted
  game -- "talking to a character" --> hosted
```

| Way | Where the model runs | Who pays | Whose key, and where it is kept |
| --- | --- | --- | --- |
| Local | the player's computer | nobody | none |
| Player's provider key, loop | provider | player | on the player's computer, in an environment variable |
| Player's provider key, talking | provider | player | on our server, encrypted, never shown again |
| Platform AI | what we configure | us, capped per player a day | ours, on the server |

## Using someone's AI subscription
A consumer chat subscription is not an API key, and we must not ask for a player's login or session token.
Anthropic [does not permit](https://code.claude.com/docs/en/legal-and-compliance) Free, Pro or Max sign-ins to be
used in other products; check each provider's current terms. So players use a **local model** or an **API key**.

A later option: a player runs **their own** AI tool on their own computer and gives it a game API key, for example
through an MCP server we publish. Their subscription stays inside their tool, under their provider's terms, and to
the game it is programmatic use of their account.

## What protects us now
| Risk | Protection | Gap |
| --- | --- | --- |
| A model tries to do something harmful | only a listed action can result; the server checks the rules again | none for actions; replies to players are free text |
| Text from a player or model steers the model (prompt injection) | there is nothing to hijack: no tools or data in reach | becomes serious once tools exist |
| A provider address used to reach our network | players pick from a fixed list; only the server's owner sets others | |
| Keys leak | encrypted at rest; never returned; key-like text removed from messages and notes; provider errors not passed on | move the encryption key to a vault in production |
| Runaway cost | daily allowance and player limit; caps in the runner and in tests | two calls at once can both pass a daily limit |
| A stolen game API key | expires, limited actions, rate limit, cannot manage keys | |
| Unsafe or abusive replies | short replies, told to suit all ages | **no content filter or moderation of replies; required before public sign-up** |
| A player's notes or skills | only affect their own character's prompt | shared skills would reach other people's AI; review first |

## Design for tools, shared skills and self-improvement
```mermaid
flowchart TB
  publish["Skill or tool published<br/>by a person or an AI"] --> scan["Automated checks:<br/>schema, licence, secrets, evals"]
  scan --> review["A person approves"]
  review --> library[("Signed, versioned library")]
  library --> policy["Policy: what this character may use,<br/>time, step and spend limits"]
  policy --> sandbox
  subgraph sandbox["Sandbox: one per run, thrown away"]
    agent["Agent harness"]
  end
  sandbox -- "allow-listed calls only" --> broker["Broker<br/>holds the keys, logs and meters"]
  broker --> model["Model"]
  broker --> api["Game API<br/>same rules as a player"]
```

Rules for building it:

1. **Text is data.** Anything from another player, AI, web page or file is never treated as an instruction to the
   platform.
2. **Keys stay outside.** The sandbox asks a broker; it never holds a provider key or a person's token.
3. **Nothing by default.** No network, no files, no secrets; each ability is granted and logged.
4. **A real boundary.** Code runs under [gVisor](https://gvisor.dev/) or a microVM such as
   [Firecracker](https://firecracker-microvm.github.io/), or as WebAssembly, never beside the game server.
5. **Self-improvement is a proposal.** An AI may try a change to its own skill and keep it only if evals say it is
   better, within budget. Changes to shared skills or to the platform go through review like anyone's.
6. **Everything is measured:** which skill, harness and model, who chose it, cost and outcome, in OpenTelemetry.
7. **A stop switch** for a skill, a character or all agents.

On a player's own machine the same harness needs the same sandbox: a shared skill must not be able to touch their
files.
