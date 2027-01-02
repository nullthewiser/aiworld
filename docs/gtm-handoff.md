# Go-to-market handoff: 0.1.0 beta

For whoever takes the desktop beta to people outside the project. Facts as of 2027-01-01.

## What is being released
The **AIWorld** desktop app (`io.github.nullthewiser.aiworld`): a creature that lives on your computer and talks
through an AI model you choose. Windows is the target. Linux and macOS builds come out of the same pipeline but
nobody has tried them.

## What you may say, and what not yet

| Safe to say | Do not say yet | Why |
| --- | --- | --- |
| Runs on your computer; no account, no tracking | "Private" or "nothing leaves your computer", without conditions | weather, map and cloud AI send data; see the app's privacy text |
| Works with Ollama and other local model apps | "Works with every provider" | cloud providers, platforms and agents have never been called with real accounts |
| Source-available, free for noncommercial use | "Open source" | PolyForm Noncommercial is not an open-source licence |
| Beta for Windows | "Tested on Windows" | a build machine installs it and plays it with a stand-in model; no person has played it on a PC |
| English, French, Spanish | "Safe for children" | AI replies are not moderated and there is no age rule |

## What only the owner can do, in order
Every step with its commands is in the [release guide](release-guide.md).

1. **Test** the 0.1.0 build with the [Windows checklist](windows-test.md). Report what fails.
2. **Decide** the rows in the table below that you want settled before people get it.
3. **Publish the beta:** `git tag v0.1.0-beta.1 <tested commit> && git push origin v0.1.0-beta.1`. The pipeline builds,
   writes checksums and publishes a pre-release with [these notes](release-notes/v0.1.0-beta.1.md).
4. **Check it:** download from the releases page, compare with `SHA256SUMS`, install once more.
5. **Website (optional):** turn on Pages and merge `release/0.1` to `main`.
6. **Announce** with the text in the [launch kit](launch-kit.md).

Only step 1 and step 3 are needed for people to get the app.

## Decisions only the owner can make

| Decision | What turns on it |
| --- | --- |
| Is this a commercial product? | [Open-Meteo's free service](https://open-meteo.com/en/terms) is for noncommercial use only; commercial use needs a paid plan or weather off by default |
| The name | "AIWORLD" is a [registered US trademark](https://trademarkdir.com/trademark/aiworld-87120001) for AI conferences. This is not a clearance search; get advice before promoting the name |
| Age guidance and reporting | needed before inviting families or children |
| Code signing | without a certificate Windows SmartScreen warns, and many people stop there |
| Support address and donation link | until then, reports arrive as public GitHub issues |
| Cloud providers | test them with your keys, or keep describing them as untested |

## Legal review wanted
The privacy text in the app and on the [legal page](legal.md) was written by the project, not a lawyer.

## Support
Ask for the report from **Settings**, **Privacy and help**, **Show diagnostics**. It has versions, the provider and
model, and recent problems, and no keys, memories or words said. The log file is at
`%APPDATA%\AIWorld\logs\main.log` on Windows; look through it before sharing.

## Open work
[Launch gaps](launch-gaps.md) lists what is missing, and the [backlog](backlog.md) what comes after.
