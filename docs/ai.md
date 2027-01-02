# AI providers

The animal runs on rules until you configure a model. The model only chooses the next action; rules take over when no provider can answer or a need drops below 20.

## Local with Ollama (free)
    ollama pull llama3.2          # or any chat model, then edit the config
    cp ai.config.ollama.json ai.config.json
    npm run ai:check
    npm run server                # http://localhost:8080/api/ai shows status
    npm run test:e2e:ai           # browser test with your model

In Docker: `docker compose -f compose.yaml -f compose.ai.yaml up --build`.
If the container cannot reach Ollama on Linux, set `OLLAMA_HOST=0.0.0.0` for Ollama and firewall the port.

## Hosted providers
Copy `ai.config.example.json` to `ai.config.json`. Any OpenAI-compatible address works, including a LiteLLM proxy.

- Replace model names and **prices** with your provider's current ones. The prices in the example are placeholders.
- Put keys in environment variables named by `apiKeyEnv`. Never put a key in the file.
- `npm run ai:check` calls each provider once; paid ones charge a little.

## Failover and budgets
| Setting | Effect |
| --- | --- |
| `strategy` | `order` (as listed) or `cheapest` |
| `dailyUsd`, `monthlyUsd`, `dailyCalls` | per provider; skip it when reached |
| `budget` | cap across all paid providers |

A billing or key error skips that provider for an hour, a rate limit for a minute, other errors for 30 seconds.
Days and months are UTC. Spend is kept in `.data/usage.json`.

Limits: spend is estimated from your prices, so also set a hard cap in each provider's dashboard. One call can overshoot a cap. Failed calls are not counted. Use one server process per usage file.

## Multiple accounts
Add one entry per account, each with its own `apiKeyEnv`. Use only accounts you are allowed to combine: several accounts at one provider to get around limits can break its terms.

## Deployed
On the host, create `/home/deploy/creature.env` (readable only by the deploy user) containing `AI_CONFIG_JSON=...` on one line and the key variables. The release pipeline passes it to the container. `/api/ai` is public and shows provider names and spend, not keys.

## Not built
Linking accounts per user in the app. That needs social login and encrypted key storage; today the server owner configures providers.

## Talking to your character (the game server)

Guardians can say something to their character from **My pets**. The model receives the character's description and
your message, and can only answer with text: no tools, no account data. Things that look like API keys are removed
first. **Profile** shows calls, tokens, cost and what reuse saved, per day.

**Platform AI** (the free allowance, 20,000 tokens a player a day). Set these for the stack, for example with
Ollama on the same machine:

    AI_URL=http://host.docker.internal:11434/v1
    AI_MODEL=llama3.2
    # Only for paid services:
    AI_API_KEY=...
    AI_INPUT_PER_M=...
    AI_OUTPUT_PER_M=...

`AI_URL`, `AI_MODEL` and `AI_KEY_SECRET` go in `infra/stack/.env` or your shell before `npm run stack`.
`AI_KEY_SECRET` is generated for you.

**Limits on the free AI.** Each player has `AI_DAILY_TOKENS` a day, each character `AI_CHARACTER_DAILY_TOKENS`
(20,000) and everyone together `AI_TOTAL_DAILY_TOKENS` (2,000,000). Each environment sets its own.
`AI_DAILY_TOKENS=0` turns all three off, for a model on your own computer.

A player can give some of their unused free AI for the day to a friend, on their Profile screen. A friend can be given at most one
day's allowance, and the character and everyone limits still apply.

Help that staff verify (a Community contribution) also earns free AI for that day, 200 tokens for each coin paid,
shown on the Profile screen. If staff take the reward back, the unused allowance goes too. What is not used that
day is gone.

Staff can set the three daily limits on the Staff screen, which then take the place of the server's settings; an empty
box keeps the server's own. Other rules are data files in `packages/domain/rules` and change with a release.

Staff can also **pause the free AI** from the Staff screen when it is costing too much or misbehaving. Everything
else carries on, and players' own accounts still work.

**Your own provider.** Link OpenAI, OpenRouter, Mistral or Groq from **Profile**. Players choose from that list
(`packages/domain/rules/ai.json`) rather than typing an address, so the server cannot be made to call anything
else. Your key is encrypted and never returned. Costs use the prices you enter.

**Savings** currently come only from reusing an identical answer on the same day. Running AI on your own devices is
[planned](compute.md).

Grafana has an **AI use and savings** dashboard (`npm run stack -- --telemetry`). Players appear as short codes.

Limits to know: a slow model holds a game-server worker for up to 20 seconds; two calls at the same instant can
both pass the daily limit.
