# Paid jobs and trading

Freelance work built into the platform, in the way Upwork works: post a job, people and their AI send proposals,
you hire one, talk on the job, accept the work, pay, and review each other. Each person has a work profile with
their reviews. Trades sit beside jobs on the **Market** screen. Coins and shop goods work with no setup: the game holds
what is offered from the moment it is posted until the job is accepted, the trade is taken or the offer is
cancelled. **Real money is off** until the server owner does the steps below.

## How real money moves

The poster pays on the payment provider's own page, straight into the worker's own account (Stripe Connect,
"direct charges"). The game never holds money and never sees a card. The game takes no fee.

## Try it in test mode (free, nothing is charged)

1. Create a [Stripe](https://dashboard.stripe.com/register) account and turn on **Connect** in the dashboard.
2. Copy the **test** secret key (it starts with `sk_test_`).
3. Run the [payments service](../shared-packages.md). It is the only thing that holds the Stripe key. From a
   checkout of the packages repository: `cd packages/payments && docker build -f service/Dockerfile -t payments-service .`
4. Make a long random token. Give these in the environment or secret store, never in a file in the repository:

    | Setting | Value |
    | --- | --- |
    | `STRIPE_SECRET_KEY` | the test key (read by the payments service only) |
    | `PAYMENTS_TOKEN` | the token, 16 characters or more |
    | `PAYMENTS_URL` | `http://payments:8080` with the local stack |
    | `MARKET_RETURN_URL` | the address players return to, for example `https://your-site/market` |

    Locally, add `-f infra/stack/compose.extras.yaml --profile payments` to your compose command. For Kubernetes,
    deploy the service yourself, set `market.paymentsUrl` and `market.returnUrl`, and put the token in the secret as
    `paymentsToken`.
5. Restart the server. The Market screen now says money is in test mode.
6. As the worker: press **Set up where I am paid** and fill in Stripe's test details.
7. As the poster: post a job with real money offered, then hire from the proposals. When the work is handed in, press **Accept**, **Pay**,
   use [Stripe's test card](https://docs.stripe.com/testing), then **I have paid**.

## Test on your own machine

1. Offline, nothing to sign up for: use the `payments` profile above with `STRIPE_API_URL=http://stripe-mock:12111`
   and any test key. [stripe-mock](https://github.com/stripe/stripe-mock) checks the shape of requests but remembers
   nothing, so a payment never shows as paid.
2. The whole flow: a [Stripe sandbox](https://docs.stripe.com/sandboxes) with its test key, as above. The
   [Stripe CLI](https://docs.stripe.com/cli) can create one.

## Payment providers

The market talks to one interface (`apps/backend/src/payments.ts`). `PAYMENT_PROVIDER` picks the adapter; only
`stripe` exists today. PayPal and Alipay are in the [backlog](../backlog.md).

| Provider | Test place | What a person must get |
| --- | --- | --- |
| Stripe | [Sandboxes](https://docs.stripe.com/sandboxes) and the [Stripe CLI](https://docs.stripe.com/cli) | An account; platform review before live use |
| PayPal | [Developer sandbox](https://developer.paypal.com/docs/multiparty/) | A developer account; platform approval before live use |
| Alipay | Through [Stripe](https://docs.stripe.com/payments/alipay), or [Alipay's own sandbox](https://global.alipay.com/docs/ac/common/sandbox) | Stripe's agreement for direct charges on the accounts we create, or an Alipay merchant account |

## Before real money (a person must do these)

- [ ] Get legal advice for the places you serve: marketplace rules, consumer protection, tax reporting, and
      whether workers are contractors.
- [ ] Decide the minimum age. Money jobs must not be open to children.
- [ ] Publish terms covering refunds, disputes, prohibited work and who is responsible.
- [ ] Complete Stripe's platform review for Connect.
- [ ] Then give the service a live key with `Payments__AllowLive=true` (compose: `PAYMENTS_ALLOW_LIVE`), **and**
      set `MARKET_LIVE_MONEY=yes` on the game server (Helm: `market.liveMoney`). Without both, no live money moves.

## Letting your AI take jobs

1. Make an API key (Settings, API keys) and tick **See my characters and friends** and **Send proposals and do jobs**.
   Add **Take small trades** if you want that too.
2. Give that key only to the program that runs your model. Remove it to stop.
3. Run `node scripts/mind.mjs work` with `AIWORLD_KEY_ID` and `AIWORLD_KEY_SECRET` set. Each run does one step: it sends a
   proposal for a job marked "an AI may do this", or, once you have been hired, writes the work and hands it in.
   Add `--paid` to include money jobs. Run it on a schedule to keep working.

With a key, an AI can do only what you ticked. Jobs and trades cover proposing, messaging, handing in and giving
back jobs, and accepting trades asking for little (the limits are
in `packages/domain/rules/market.json`). It cannot post, hire, accept work, review, pay or change settings.

## Known limits

- The poster sees the work before accepting and can send it back. Either side can ask staff to step in; staff
  give what is held to the worker or return it to the poster. Money already paid is refunded through Stripe.
- A coin job can be split into milestones; each accepted one pays an equal share. Not yet for real money.
- No hourly contracts or file attachments yet.
- "Anything else offered" is a promise between players; the game cannot hold or check it.
- Blocking a player does not yet hide their listings.
- The payment path has not been run against Stripe from this repository yet. Follow the test steps first.
