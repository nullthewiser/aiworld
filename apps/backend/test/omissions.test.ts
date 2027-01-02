// What a call or a store may leave out, and a paid job from offer to release.
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'mocha';
import * as ai from '../src/ai.ts';
import * as commons from '../src/commons.ts';
import * as connect from '../src/connect.ts';
import * as market from '../src/market.ts';
import { me } from '../src/me.ts';
import * as pets from '../src/pets.ts';
import { stripe } from '../src/payments/stripe.ts';
import { load, petWrite } from '../src/store.ts';
import { FakeServer } from './fake.ts';

let server: FakeServer, ann: string, bo: string, id: string;
const a = () => server.call(ann);
const b = () => server.call(bo);

beforeEach(() => {
  server = new FakeServer();
  ann = server.player('ann');
  bo = server.player('bo');
  id = pets.create(a(), { name: 'Birch' }).id;
});

describe('things Nakama or a person may leave out', () => {
  const item = { move: 'post', fields: { title: 'Sweep', give: { coins: 5 } } };

  it('answers an unkind word with a refusal', () => {
    assert.throws(() => ai.talk(a(), { petId: id, message: 'i hate you' }), /not a kind thing/);
  });
  it('takes an entry or a listing with no fields, and says what is missing', () => {
    assert.throws(() => commons.change(a(), { collection: 'library', move: 'add' }), /choose/);
    assert.throws(() => market.change(a(), { move: 'post' }), /write the title/);
    assert.equal(market.change(a(), { move: 'profile' }).profile.headline, '');
  });
  it('shows no profile for someone whose account has gone, and no coins for an empty wallet', () => {
    market.change(a(), item);
    server.names.delete(ann);
    server.wallets.delete(bo);
    const shown = market.list(b());
    assert.deepEqual([shown.coins, shown.listings[0]?.poster], [0, undefined]);
  });
  it('limits a household to three, even by breeding, and wants a name', () => {
    pets.create(a(), { name: 'Two' });
    pets.create(a(), { name: 'Three' });
    assert.throws(() => pets.breed(a(), { petId: id, otherPetId: id, name: 'Kit' }), /at most three/);
  });
  it('sends them the way asked for', () => {
    assert.throws(() => pets.live(a(), { petId: id, doing: 'eat', by: 'broomstick' }), /way to travel/);
  });
  it('shows nobody’s companions or diary as empty lists', () => {
    const kept = load(a(), id).pet;
    delete kept.diary;
    delete kept.companions;
    server.storageWrite([petWrite(kept, load(a(), id).version) as never]);
    const [mine] = me(a()).pets;
    assert.deepEqual([mine?.diary, mine?.companions], [[], []]);
    assert.doesNotThrow(() => { connect.tell(a(), load(a(), id).pet); });
  });
});

describe('a paid job', () => {
  let reply: object;
  beforeEach(() => {
    Object.assign(server.env, { PAYMENTS_URL: 'http://payments:8080', PAYMENTS_TOKEN: 'x'.repeat(16), MARKET_RETURN_URL: 'https://example.test/market' });
    server.httpRequest = (url) => ({ code: 200, body: JSON.stringify(url.endsWith('/v1/mode') ? { mode: 'test' } : reply) });
  });
  const act = (call: ReturnType<typeof a>, move: string, more: object = {}) => market.change(call, { move, ...more });

  it('needs somewhere to be paid, and is released only once the money has arrived', () => {
    const job = act(a(), 'post', { fields: { title: 'Sweep', cents: 500, currency: 'cad' } }).listings[0]?.id ?? '';
    assert.throws(() => act(b(), 'apply', { id: job, note: 'Me.' }), /set up where you are paid/);
    reply = { succeeded: true, connectedAccountId: 'acct_1', url: 'https://example.test/setup' };
    assert.equal(act(b(), 'payouts').url, 'https://example.test/setup');
    act(b(), 'apply', { id: job, note: 'Me.' });
    act(a(), 'hire', { id: job, applicant: 'bo' });
    act(b(), 'submit', { id: job, work: 'Swept.' });
    act(a(), 'accept', { id: job });
    assert.throws(() => act(a(), 'paid', { id: job }), /not arrived/);
    reply = { id: 'cs_1', url: 'https://example.test/pay' };
    assert.equal(act(a(), 'pay', { id: job }).url, 'https://example.test/pay');
    reply = { reference: job, amountMinor: 500, currency: 'cad', paymentStatus: 'paid' };
    assert.equal(act(a(), 'paid', { id: job }).listings[0]?.status, 'done');
  });
});

describe('safety nets', () => {
  it('wants a name for the young, once the parents are grown', () => {
    const other = pets.create(a(), { name: 'Moss' }).id;
    const grown = server.call(ann, Date.UTC(2027, 0, 21));
    assert.throws(() => pets.breed(grown, { petId: id, otherPetId: other }), /name must be/);
  });
  it('asks the payment adapter nothing while money is off, however it is reached', () => {
    assert.throws(() => stripe.checkout(a(), { listing: 'l', account: 'a', cents: 500, currency: 'cad', title: 't' }), /not set up/);
    assert.equal(server.asked.length, 0);
  });
  it('treats a wallet with no coins field as empty, and a character with no loop yet', () => {
    server.accountGetId = () => ({ wallet: {}, customId: '' }) as never;
    assert.equal(market.list(a()).coins, 0);
    const kept = load(a(), id);
    delete kept.pet.diary;
    delete kept.pet.companions;
    delete kept.pet.loop;
    server.storageWrite([petWrite(kept.pet, kept.version) as never]);
    assert.deepEqual(me(a()).pets[0]?.companions, []);
  });
});

describe('a character with a past', () => {
  it('shows it to their guardian', () => {
    const kept = load(a(), id);
    kept.pet.history = [{ day: 1, form: 'sage' }] as never;
    kept.pet.companions = [{ kind: 'otter', metAt: 1 }] as never;
    server.storageWrite([petWrite(kept.pet, kept.version) as never]);
    assert.ok(me(a()).pets[0]?.history?.some((h) => (h as { form?: string }).form === 'sage'));
    assert.equal(me(a()).pets[0]?.companions?.length, 1);
  });
});
