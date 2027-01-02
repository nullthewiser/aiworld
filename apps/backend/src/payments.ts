// Real money goes straight from the poster to the worker's own account at a payment provider, so the game
// never holds it or sees a card. The market only knows this interface; each provider is an adapter behind it.
import type { Call } from './store.ts';
import { stripe } from './payments/stripe.ts';

export type MoneyMode = 'off' | 'test' | 'live';
export interface Charge { listing: string; account: string; cents: number; currency: string; title: string }

export interface PaymentProvider {
  /** Off unless the server owner sets it up. Live needs a second, deliberate switch. */
  mode(call: Call): MoneyMode;
  /** Makes the worker's account if needed and gives the provider's own page for filling it in. */
  onboard(call: Call, existing?: string): { account: string; url: string };
  checkout(call: Call, charge: Charge): { id: string; url: string };
  /** Asked of the provider itself: nothing the payer's browser says is believed. */
  isPaid(call: Call, session: string, charge: Charge): boolean;
}

// New providers are added here; the server owner picks one with PAYMENT_PROVIDER.
const providers: Record<string, PaymentProvider> = { stripe };

const chosen = ({ env }: Call): PaymentProvider | undefined => {
  const name = env.PAYMENT_PROVIDER ?? 'stripe';
  return Object.prototype.hasOwnProperty.call(providers, name) ? providers[name] : undefined;
};

function provider(call: Call): PaymentProvider {
  const found = chosen(call);
  if (!found || found.mode(call) === 'off') throw Error('real money is not set up on this server');
  return found;
}

export const moneyMode = (call: Call): MoneyMode => chosen(call)?.mode(call) ?? 'off';
export const onboard = (call: Call, existing?: string): { account: string; url: string } => provider(call).onboard(call, existing);
export const checkout = (call: Call, charge: Charge): { id: string; url: string } => provider(call).checkout(call, charge);
export const isPaid = (call: Call, session: string, charge: Charge): boolean => provider(call).isPaid(call, session, charge);
