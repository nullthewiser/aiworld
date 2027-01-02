// What any payment adapter must do, checked against a stand-in for the provider.
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'mocha';
import * as payments from '../src/payments.ts';
import { FakeServer } from './fake.ts';

const charge: payments.Charge = { listing: 'l1', account: 'acct_1', cents: 500, currency: 'cad', title: 'Sweep' };
// Made up on the spot: nothing that looks like a key is kept in the repository.
const key = (kind: 'test' | 'live') => `sk_${kind}_${'x'.repeat(8)}`;

describe('payment adapter', () => {
  let server: FakeServer;
  const call = () => server.call(server.player('ann'));
  const paid = (over: object) => {
    server.answer = { code: 200, body: JSON.stringify({ payment_status: 'paid', amount_total: 500, currency: 'cad', metadata: { listing: 'l1' }, ...over }) };
    return payments.isPaid(call(), 'cs_1', charge);
  };
  beforeEach(() => {
    server = new FakeServer();
    Object.assign(server.env, { STRIPE_SECRET_KEY: key('test'), MARKET_RETURN_URL: 'https://example.test/market' });
  });

  it('is off until the owner sets it up, and then sends nothing', () => {
    delete server.env.MARKET_RETURN_URL;
    assert.equal(payments.moneyMode(call()), 'off');
    assert.throws(() => payments.checkout(call(), charge), /not set up/);
    assert.equal(server.asked.length, 0);
  });
  it('needs a second switch before a live key does anything', () => {
    server.env.STRIPE_SECRET_KEY = key('live');
    assert.equal(payments.moneyMode(call()), 'off');
    server.env.MARKET_LIVE_MONEY = 'yes';
    assert.equal(payments.moneyMode(call()), 'live');
  });
  it('is off for a provider nobody has written', () => {
    server.env.PAYMENT_PROVIDER = 'constructor';
    assert.equal(payments.moneyMode(call()), 'off');
    assert.throws(() => payments.onboard(call()), /not set up/);
  });
  it('charges into the account of the worker', () => {
    server.answer = { code: 200, body: JSON.stringify({ id: 'cs_1', url: 'https://example.test/pay' }) };
    assert.equal(payments.checkout(call(), charge).id, 'cs_1');
    assert.equal(server.asked[0]?.headers['Stripe-Account'], 'acct_1');
    assert.match(server.asked[0].body, /unit_amount%5D=500/);
  });
  it('believes a payment only when every detail matches', () => {
    assert.equal(paid({}), true);
    for (const wrong of [{ payment_status: 'unpaid' }, { amount_total: 1 }, { currency: 'usd' }, { metadata: { listing: 'other' } }]) assert.equal(paid(wrong), false);
  });
  it('says so when the provider refuses', () => {
    server.answer = { code: 402, body: '{}' };
    assert.throws(() => payments.checkout(call(), charge), /refused/);
  });
  it('uses a local stand-in with a test key, never with a live one', () => {
    server.env.STRIPE_API_URL = 'http://stripe-mock:12111/v1/';
    server.answer = { code: 200, body: '{"id":"cs_1","url":"u"}' };
    payments.checkout(call(), charge);
    Object.assign(server.env, { STRIPE_SECRET_KEY: key('live'), MARKET_LIVE_MONEY: 'yes' });
    payments.checkout(call(), charge);
    assert.deepEqual(server.asked.map((a) => new URL(a.url).host), ['stripe-mock:12111', 'api.stripe.com']);
  });
});
