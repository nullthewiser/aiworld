// What any payment adapter must do, checked against a stand-in for the provider.
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'mocha';
import * as payments from '../src/payments.ts';
import { FakeServer } from './fake.ts';

const charge: payments.Charge = { listing: 'l1', account: 'acct_1', cents: 500, currency: 'cad', title: 'Sweep' };
const charged = { reference: 'l1', amountMinor: 500, currency: 'cad', paymentStatus: 'paid' };

describe('payment adapter', () => {
  let server: FakeServer;
  let mode: string;
  let reply: object;
  const call = () => server.call(server.player('ann'));
  const sent = () => server.asked.filter((a) => !a.url.endsWith('/v1/mode'));
  const paid = (over: object) => {
    reply = { ...charged, ...over };
    return payments.isPaid(call(), 'cs_1', charge);
  };
  beforeEach(() => {
    server = new FakeServer();
    mode = 'test';
    reply = { id: 'cs_1', url: 'https://example.test/pay' };
    Object.assign(server.env, { PAYMENTS_URL: 'http://payments:8080', PAYMENTS_TOKEN: 'x'.repeat(16), MARKET_RETURN_URL: 'https://example.test/market' });
    server.httpRequest = (url, _method, headers, body) => {
      server.asked.push({ url, headers, body });
      return { code: server.answer.code, body: JSON.stringify(url.endsWith('/v1/mode') ? { mode } : reply) };
    };
  });

  it('is off until the owner sets it up, and then sends nothing', () => {
    delete server.env.MARKET_RETURN_URL;
    assert.equal(payments.moneyMode(call()), 'off');
    assert.throws(() => payments.checkout(call(), charge), /not set up/);
    assert.equal(server.asked.length, 0);
  });
  it('needs a second switch before live money moves', () => {
    mode = 'live';
    assert.equal(payments.moneyMode(call()), 'off');
    server.env.MARKET_LIVE_MONEY = 'yes';
    assert.equal(payments.moneyMode(call()), 'live');
  });
  it('is off when the service cannot be reached or has no key', () => {
    mode = 'off';
    assert.equal(payments.moneyMode(call()), 'off');
    server.answer = { code: 500, body: '' };
    assert.equal(payments.moneyMode(call()), 'off');
  });
  it('is off for a provider nobody has written', () => {
    server.env.PAYMENT_PROVIDER = 'constructor';
    assert.equal(payments.moneyMode(call()), 'off');
    assert.throws(() => payments.onboard(call()), /not set up/);
  });
  it('charges into the account of the worker, with its token', () => {
    assert.equal(payments.checkout(call(), charge).id, 'cs_1');
    const [asked] = sent();
    assert.equal(asked?.headers.Authorization, 'Bearer ' + 'x'.repeat(16));
    const [wanted] = JSON.parse(asked.body) as [Record<string, unknown>];
    assert.deepEqual([wanted.connectedAccountId, wanted.amountMinor, wanted.reference], ['acct_1', 500, 'l1']);
  });
  it('makes one account for a worker, and no second one', () => {
    reply = { succeeded: true, connectedAccountId: 'acct_2', url: 'https://example.test/setup' };
    assert.equal(payments.onboard(call()).account, 'acct_2');
    assert.match(sent()[0]?.body ?? '', /"idempotencyKey":"account-/);
    assert.equal(payments.onboard(call(), 'acct_9').account, 'acct_9');
    assert.equal(sent().length, 3);
  });
  it('believes a payment only when every detail matches', () => {
    assert.equal(paid({}), true);
    for (const wrong of [{ paymentStatus: 'unpaid' }, { amountMinor: 1 }, { currency: 'usd' }, { reference: 'other' }]) assert.equal(paid(wrong), false);
  });
  it('says so when the provider refuses', () => {
    reply = { succeeded: false };
    assert.throws(() => payments.onboard(call()), /refused/);
  });
});
