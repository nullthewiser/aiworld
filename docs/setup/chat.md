# Discord and Slack news

Needs a game server with `AI_KEY_SECRET` set ([server settings](server.md)).

## Discord
1. In your server, open **Server Settings**, **Integrations**, **Webhooks**.
2. **New Webhook**, pick the channel, **Copy Webhook URL**.

## Slack
1. At <https://api.slack.com/apps> create an app for your workspace.
2. Turn on **Incoming Webhooks**, **Add New Webhook to Workspace**, pick the channel and copy the address.

## Then
In the game: **Settings**, **Post news to your chat**, paste, **Save**. Save it empty to stop. Anyone with the address
can post to that channel, so treat it like a password.
