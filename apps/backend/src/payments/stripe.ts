// Stripe Connect through the shared payments service: the payer pays on Stripe's page, into the worker's own account.
// The Stripe code and the secret key live in that service, not here. See docs/shared-packages.md.
import type { Charge, MoneyMode, PaymentProvider } from '../payments.ts';
import type { Call } from '../store.ts';

const ready = ({ env }: Call): boolean => Boolean(env.PAYMENTS_URL && env.PAYMENTS_TOKEN && env.MARKET_RETURN_URL);

function request(call: Call, path: string, args?: unknown[]): unknown {
  const headers = { Authorization: 'Bearer ' + String(call.env.PAYMENTS_TOKEN), 'Content-Type': 'application/json' };
  const res = call.nk.httpRequest(String(call.env.PAYMENTS_URL) + path, args ? 'post' : 'get', headers, args ? JSON.stringify(args) : '', 10000);
  if (res.code !== 200) throw Error('the payment provider refused the request');
  return JSON.parse(res.body) as unknown;
}

// Live keys need a second switch here as well as in the service: real money has legal duties. See docs/setup/paid-jobs.md.
function mode(call: Call): MoneyMode {
  if (!ready(call)) return 'off';
  let found: unknown;
  try {
    found = (request(call, '/v1/mode') as { mode?: unknown }).mode;
  } catch {
    return 'off';
  }
  if (found === 'test') return 'test';
  return found === 'live' && call.env.MARKET_LIVE_MONEY === 'yes' ? 'live' : 'off';
}

function ask(call: Call, path: string, args: unknown[]): unknown {
  if (mode(call) === 'off') throw Error('real money is not set up on this server');
  return request(call, path, args);
}

// The service answers 200 with succeeded false when Stripe says no.
function done<T extends { succeeded?: boolean }>(answer: unknown): T {
  const result = answer as T;
  if (!result.succeeded) throw Error('the payment provider refused the request');
  return result;
}

function onboard(call: Call, existing?: string): { account: string; url: string } {
  const account = existing ?? done<{ succeeded: boolean; connectedAccountId: string }>(ask(call, '/v1/stripe/createConnectedAccount', [{
    tenantId: call.userId, businessName: '', country: '', defaultCurrency: '', email: '', feeModel: '',
    platformFeePercent: 0, idempotencyKey: 'account-' + call.userId,
  }])).connectedAccountId;
  const back = String(call.env.MARKET_RETURN_URL);
  const { url } = done<{ succeeded: boolean; url: string }>(ask(call, '/v1/stripe/createOnboardingLink', [account, back, back]));
  return { account, url };
}

function checkout(call: Call, charge: Charge): { id: string; url: string } {
  const back = String(call.env.MARKET_RETURN_URL);
  return ask(call, '/v1/checkout/open', [{
    reference: charge.listing, amountMinor: charge.cents, currency: charge.currency, description: charge.title,
    successUrl: back, cancelUrl: back, connectedAccountId: charge.account,
  }]) as { id: string; url: string };
}

interface Session { paymentStatus?: string; amountMinor?: number; currency?: string; reference?: string }

function isPaid(call: Call, session: string, charge: Charge): boolean {
  const found = ask(call, '/v1/checkout/get', [session, charge.account]) as Session;
  return found.paymentStatus === 'paid' && found.amountMinor === charge.cents && found.currency === charge.currency && found.reference === charge.listing;
}

export const stripe: PaymentProvider = { mode, onboard, checkout, isPaid };
