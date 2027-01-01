# Local mode: the desktop app on your own computer

No Docker, account or internet. The desktop app runs the same game rules as the server, saves on your PC, and
your character thinks with a model on your PC.

1. Install [Ollama](https://ollama.com) and run `ollama pull llama3.2`.
2. From the repository: `npm ci`, then `npm run desktop`. (Or install a release.)
3. Create a character on the **Create** tab. Talk to them, care for them, or leave them to it.

| What | Where |
| --- | --- |
| Saved game and memories | the app's user data folder (`%APPDATA%\@creature\desktop` from source) |
| Another model | **Settings**, **AI on this computer** |
| Another local AI server (OpenAI-compatible) | set `AIWORLD_AI_URL` |
| A shared server instead | **Settings**, **World server**, or start with `--url=` |

While a slow model is writing a reply, other screens wait for it.

Without Ollama running, everything works except talking, and the character acts from habit.

Not in local mode: friends and visits (there is one player), API keys, linking a hosted AI account, and moving a
character to or from a server.
