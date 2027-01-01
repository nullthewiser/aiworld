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
