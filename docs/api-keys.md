# API keys, roles and moderation

## API keys
A signed-in player can make up to five keys, each lasting 1 to 365 days, from **Settings**. The secret is shown
once and stored hashed by OpenIddict.

    TOKEN=$(curl -s http://localhost:8080/auth/connect/token \
      -d grant_type=client_credentials -d client_id=$KEY_ID -d client_secret=$KEY_SECRET | jq -r .access_token)
    curl -s http://localhost:8080/api/rpc/me -H "Authorization: Bearer $TOKEN" -d '{}'

- A key can only do the everyday things listed under `scripts` in `packages/domain/rules/access.json`
- A key cannot make, list or remove keys
- The game knows a call came from a key. Others see it on the leaderboard
- Removing a key takes effect within about 15 minutes (token lifetime plus the gateway's session cache)
- Scripts are limited to 60 calls a minute per address

We cannot tell who or what is holding a key. If you give it to an outside AI tool, that shows as programmatic
use of your account and you are responsible for it. The game's own AI is never given keys.

## Roles
Defined in `packages/domain/rules/access.json` and checked with [CASL](https://casl.js.org).

| Role | Can |
| --- | --- |
| player | play, report others |
| volunteer | read reports |
| moderator | read and close reports, look up players, suspend up to 72 hours, ask for a ban, read the audit log |
| admin | everything, including roles, approving bans and site switches |

Admins are the accounts named in `ADMIN_SUBJECTS` (for example `google:1234`). The local stack defaults to the
test user `admin`. A ban needs one person to ask and a **different** admin to approve.
