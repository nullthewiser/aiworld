# MVP (0.1)

The **desktop app on your own computer with a local AI model** ([local mode](local-mode.md)). It needs no account,
server or Docker. Its features are built; what is left is release work ([backlog](backlog.md)).

| What | Checked how | Not checked |
| --- | --- | --- |
| The app runs the game itself and saves on your computer | installed and played automatically on a Windows build machine | by a person, on a real PC |
| Talking to your character; it acts on its own while the app is open | with Ollama on Linux; with a stand-in model on Windows | with Ollama on Windows |
| Backup, restore, delete everything, work offline | browser tests | by a person |

## Try it
Take the installer from the newest green
[release run on release/0.1](https://github.com/nullthewiser/aiworld/actions/workflows/release.yml?query=branch%3Arelease%2F0.1+is%3Asuccess)
(artifact `desktop-windows-latest`) and follow the [Windows test checklist](windows-test.md). Nothing is code signed
yet, so Windows warns you.

## Run a shared world from source
This is not part of the MVP, but it works: see [getting started](getting-started.md) and the [local stack](stack.md).
