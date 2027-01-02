# Server settings and secrets

Put these in `infra/stack/.env` (local stack) or your cluster's secret. Never commit them.

| Setting | What it does | How to get it |
| --- | --- | --- |
| `AI_KEY_SECRET` | Seals players' own AI keys and chat addresses | any 32 or more random characters; `npm run stack` makes one |
| `AI_URL`, `AI_MODEL`, `AI_API_KEY` | The AI the server offers players | from your provider or local model ([AI setup](../ai.md)) |
| `BRIDGE_URL`, `BRIDGE_TOKEN`, `BRIDGE_WORLD` | Block world and other game engines | [block world](block-world.md) |
| `EVENTS_URL`, `EVENTS_SECRET` | Sends every diary event to your own service | your receiver's address; any long random secret |

## Checking events you receive
Each request body is one [CloudEvent](https://cloudevents.io/). The header `x-aiworld-signature` is `sha256=` followed
by the HMAC-SHA256 of the body using `EVENTS_SECRET`. Reject anything that does not match.

Changing `AI_KEY_SECRET` makes stored keys and chat addresses unreadable: players must paste them again.
