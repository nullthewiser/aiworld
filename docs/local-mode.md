# Local mode: the desktop app on your own computer

No Docker or account, and no internet needed with a model on your PC (turn on **Work offline** in Settings; there is then no weather or map,
and cloud AI and world servers cannot be used). The desktop app runs the same game rules as the server, saves on your PC, and
your character thinks with a model on your PC.

1. Install [Ollama](https://ollama.com) and run `ollama pull llama3.2`.
2. From the repository: `npm ci`, then `npm run desktop`. (Or install a release.)
3. Create a character on the **Create** tab. Talk to them, care for them, or leave them to it.

| What | Where |
| --- | --- |
| Saved game and memories | the app's user data folder (`%APPDATA%\AIWorld` on Windows) |
| Another AI or model | **Settings**, **AI** ([every provider](providers.md)) |
| A shared server instead | **Settings**, **World server**, or start with `--url=` |

The rest of the app keeps working while a reply is being written.

## Moving to another computer
**Settings**, **Backup** saves your characters and memories to one file, without your AI key, and restores it on
another computer. Restoring replaces the game there; what it held is kept as `before-restore.json` in the app's
user data folder.

## When something goes wrong
**Settings**, **Privacy and help**, **Show diagnostics** gives a report to paste into an issue. The log file is in
the `logs` folder of the app's user data folder.

Without Ollama running, everything works except talking, and the character acts from habit.

Not in local mode: friends and visits (there is one player), API keys, linking a hosted AI account, and moving a
character to or from a server.
