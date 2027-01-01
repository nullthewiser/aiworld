# Community-hosted worlds (after the MVP)

Nothing here is built. People run a world on their own machine or hosting, and can link it to the platform.
This adds places to play and takes load off our servers.

## Modes
| Mode | What it means |
| --- | --- |
| Standalone | Runs on its own, no connection to the platform. Works today: this is the local stack |
| Private | Linked, visible only to people the host invites |
| Listed | Linked and shown in a directory, with health and player counts |
| Blended | Travel between this world and others |

## What must not be trusted
Signed releases and file hashes show what **we** published. They cannot prove that a server someone else runs is
unchanged. So the platform treats every linked world as untrusted:

- Accounts and sign-in stay with the platform; a world gets a token limited to that world, never the person's own
- Coins, items and achievements earned there stay there, unless the platform can verify them itself
- AI keys, memories and private data are never sent to a world
- What a world sends is checked and sanitised like any other input; links can be cut off centrally

## Linking
- Register a world, get its own credentials (OpenIddict client), rotate or revoke them
- Versioned protocol; health checks; the world reports telemetry the platform chooses to accept
- A small, documented set of settings and extension points; safety rules cannot be turned off for linked worlds
- Signed images and packages with a software bill of materials, so hosts can check what they install
- Reporting and moderation apply; terms for hosts, including what data they may keep

## Reuse before building
OpenIddict for world credentials, OpenTelemetry for reporting, Helm and Compose for installing, Sigstore cosign
for signing. Matrix or ActivityPub are candidates for messaging between worlds.
