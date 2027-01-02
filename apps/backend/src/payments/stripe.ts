// Stripe Connect, "direct charges": the payer pays on Stripe's page, into the worker's own account.
import type { Charge, MoneyMode, PaymentProvider } from '../payments.ts';
import type { Call } from '../store.ts';

const API = 'https://api.stripe.com/v1/';
// A local stand-in may be used with a test key only: a live key is never sent anywhere but Stripe.
const api = ({ env }: Call): string => (env.STRIPE_API_URL && env.STRIPE_SECRET_KEY?.startsWith('sk_test_') ? env.STRIPE_API_URL : API);
// Live keys need a second switch: real money has legal duties. See docs/setup/paid-jobs.md.
function mode({ env }: Call): MoneyMode {
  const { STRIPE_SECRET_KEY: key = '', MARKET_LIVE_MONEY: live, MARKET_RETURN_URL: back } = env;
  if (!back) return 'off';
  if (key.startsWith('sk_test_')) return 'test';
  return key.startsWith('sk_live_') && live === 'yes' ? 'live' : 'off';
}

const form = (fields: Record<string, string>) =>
  Object.keys(fields).map((name) => `${encodeURIComponent(name)}=${encodeURIComponent(String(fields[name]))}`).join('&');

interface Ask { account?: string; once?: string; fields?: Record<string, string> }

function ask(call: Call, path: string, { account, once, fields }: Ask = {}): unknown {
  if (mode(call) === 'off') throw Error('real money is not set up on this server');
  const headers: Record<string, string> = { Authorization: 'Bearer ' + String(call.env.STRIPE_SECRET_KEY), 'Content-Type': 'application/x-www-form-urlencoded' };
  if (account) headers['Stripe-Account'] = account;
  if (once) headers['Idempotency-Key'] = once;
  const res = call.nk.httpRequest(api(call) + path, fields ? 'post' : 'get', headers, fields ? form(fields) : '', 10000);
  if (res.code !== 200) throw Error('the payment provider refused the request');
  return JSON.parse(res.body) as unknown;
}

function onboard(call: Call, existing?: string): { account: string; url: string } {
  const account = existing ?? (ask(call, 'accounts', { once: 'account-' + call.userId, fields: { type: 'express' } }) as { id: string }).id;
  const back = String(call.env.MARKET_RETURN_URL);
  const { url } = ask(call, 'account_links', { fields: { account, type: 'account_onboarding', refresh_url: back, return_url: back } }) as { url: string };
  return { account, url };
}

function checkout(call: Call, charge: Charge): { id: string; url: string } {
  const back = String(call.env.MARKET_RETURN_URL);
  return ask(call, 'checkout/sessions', { account: charge.account, fields: {
    mode: 'payment', success_url: back, cancel_url: back, 'metadata[listing]': charge.listing,
    'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': charge.currency,
    'line_items[0][price_data][unit_amount]': String(charge.cents), 'line_items[0][price_data][product_data][name]': charge.title,
  } }) as { id: string; url: string };
}

interface Session { payment_status?: string; amount_total?: number; currency?: string; metadata?: { listing?: string } }

function isPaid(call: Call, session: string, charge: Charge): boolean {
  const found = ask(call, 'checkout/sessions/' + encodeURIComponent(session), { account: charge.account }) as Session;
  return found.payment_status === 'paid' && found.amount_total === charge.cents && found.currency === charge.currency && found.metadata?.listing === charge.listing;
}

export const stripe: PaymentProvider = { mode, onboard, checkout, isPaid };
