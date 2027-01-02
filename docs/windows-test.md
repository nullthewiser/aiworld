# Testing the beta on Windows

About 20 minutes. Take the newest green
[release run on `release/0.1`](https://github.com/nullthewiser/aiworld/actions/workflows/release.yml?query=branch%3Arelease%2F0.1+is%3Asuccess),
get its pipeline artifact `desktop-windows-latest`, unzip it and run the `.exe`. It is not signed: choose **More
info**, **Run anyway**.

| # | Do this | It should |
| --- | --- | --- |
| 1 | Install and open it, before installing Ollama | show a welcome that says how to get an AI, with no demo animal |
| 2 | Create a character | appear with its needs; care actions work |
| 3 | Install [Ollama](https://ollama.com), run `ollama pull llama3.2`, reopen the app | **Settings**, **AI**, **Test** answers |
| 4 | Talk to your character | reply in character; note how many seconds the first and second replies take |
| 5 | While it is writing, switch screens | stay responsive |
| 6 | Leave it open for 10 minutes | your character does things on its own |
| 7 | Close and reopen | the same character, needs and memories |
| 8 | Look at the weather and map | match your city, or let you type it |
| 9 | Turn on **Work offline** | weather and map go; talking still works |
| 10 | **Settings**, **Privacy and help**, **Show diagnostics** | versions and your model, nothing private |
| 11 | **Download my data** | save a file with your character in it |
| 12 | **Settings**, **Backup**, **Save a backup**, then restore that file | save a file; the same character afterwards |
| 13 | Uninstall, install again | tell us whether your character is still there |
| 14 | **Settings**, **Privacy and help**, both links | open in your web browser |

## What to send back
For each thing that went wrong: the row number, what you saw, and a screenshot if it helps. Add the diagnostics
report, your PC's memory and graphics card, and how the replies felt (too slow, dull, odd).
