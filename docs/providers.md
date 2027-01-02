# AI providers

The desktop app talks to any OpenAI-compatible chat API. Pick one in **Settings**, **AI**, then press **Test**.
The list lives in `packages/domain/rules/providers.json`. Only Ollama has been run against the real thing; the
others are built to their published addresses and are **not yet tried with an account**. A weekly pipeline run
(`providers`) asks each cloud address for a chat without a key, to catch one that has moved.

## On your computer
No key, no cost. Change the address if you moved the port. Foundry Local picks its own port: copy it in.

| Provider | Address |
| --- | --- |
| Ollama | `http://127.0.0.1:11434/v1` |
| LM Studio | `http://127.0.0.1:1234/v1` |
| llama.cpp server | `http://127.0.0.1:8080/v1` |
| llamafile | `http://127.0.0.1:8080/v1` |
| LocalAI | `http://127.0.0.1:8080/v1` |
| vLLM | `http://127.0.0.1:8000/v1` |
| Jan | `http://127.0.0.1:1337/v1` |
| GPT4All | `http://127.0.0.1:4891/v1` |
| KoboldCpp | `http://127.0.0.1:5001/v1` |
| text-generation-webui | `http://127.0.0.1:5000/v1` |
| Docker Model Runner | `http://127.0.0.1:12434/engines/v1` |
| Foundry Local | `http://127.0.0.1:5272/v1` |

## Which model on your computer
**Use `llama3.2` (the app's first choice) if your computer can hold it**: about 2 GB of download. It varied what the
character did the most in our test. On a small computer, `llama3.2:1b` works, with an unusable answer now and then.

Measured on 2027-01-01 with `npm run mind:bench -- --hours 4` on two ARM processor cores, no graphics card. Times on
your computer will differ; the short runs show tendencies, not a ranking.

| Model | Seconds per thought | What the character did |
| --- | --- | --- |
| `llama3.2:3b` | 3.8 | played, rested, explored, ate |
| `qwen2.5:3b` | 3.8 | explored, played, rested, waited |
| `gemma2:2b` | 2.5 | rested, waited, played |
| `llama3.2:1b` | 0.8 | waited, rested, some of the rest; 4 of 28 answers unusable |
| `qwen2.5:1.5b` | 1.9 | mostly explored |
| `qwen2.5:0.5b` | 0.6 | only rested: not recommended |

A model that does not answer costs nothing: the character falls back on looking after its lowest need.

## Cloud, with your own key
| Provider | Address |
| --- | --- |
| OpenAI | `https://api.openai.com/v1` |
| Anthropic | `https://api.anthropic.com/v1` |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| Mistral | `https://api.mistral.ai/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| Together AI | `https://api.together.xyz/v1` |
| Fireworks | `https://api.fireworks.ai/inference/v1` |
| DeepSeek | `https://api.deepseek.com/v1` |
| xAI | `https://api.x.ai/v1` |
| Cohere | `https://api.cohere.ai/compatibility/v1` |
| Cerebras | `https://api.cerebras.ai/v1` |
| Perplexity | `https://api.perplexity.ai` |
| Hugging Face | `https://router.huggingface.co/v1` |
| NVIDIA | `https://integrate.api.nvidia.com/v1` |
| DigitalOcean | `https://inference.do-ai.run/v1` |

## Cloud platforms
| Provider | Address |
| --- | --- |
| Amazon Bedrock | `https://bedrock-runtime.{region}.amazonaws.com/openai/v1` |
| Amazon Bedrock (Mantle) | `https://bedrock-mantle.{region}.api.aws/v1` |
| Microsoft Foundry | `https://{resource}.openai.azure.com/openai/v1` |
| Google Vertex AI | `https://aiplatform.googleapis.com/v1/projects/{project}/locations/{location}/endpoints/openapi` |
| Cloudflare Workers AI | `https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1` |

- **Bedrock:** use an Amazon Bedrock API key. The runtime address has no model list, so type the model ID.
- **Foundry:** type your deployment name as the model.
- **Vertex AI:** no key; run `gcloud auth application-default login` first. Models look like `google/<model>`.

## Agents
| Agent | Address | Turn its API on |
| --- | --- | --- |
| Hermes Agent | `http://127.0.0.1:8642/v1` | `API_SERVER_ENABLED=true` and `API_SERVER_KEY` in `~/.hermes/.env`; model `hermes-agent` |
| OpenClaw | `http://127.0.0.1:18789/v1` | `gateway.http.endpoints.chatCompletions.enabled: true`; key is the gateway token; model `openclaw/default` |

**An agent can run commands and change files on your computer.** What you type to your character, your notes and
character names reach it, and it may act on them. Give the game its own agent profile with tools turned off. The
app asks you to confirm before using one.

## Keys and spending
- A key is encrypted by the operating system (Windows DPAPI, macOS Keychain, a Linux keyring). Where there is no
  safe store it is kept only until the app closes. It is never sent back to the screen.
- A key belongs to one address. Changing provider or address drops it.
- Anything that may bill you stops the character's own thinking after 200 requests a day (you can change this), and
  talking after 50,000 tokens a day. Your provider's own spending limit is the firm one: set it there too.
- `AIWORLD_AI_URL`, `AIWORLD_AI_MODEL` and `AIWORLD_AI_KEY` set the first choice without the screen.

A shared server offers players only the cloud providers with fixed addresses, never local ones, platforms or agents.
