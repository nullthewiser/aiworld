// What the server does at its edges: chats, the block world, shared records and the market's own moves.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { beforeEach, describe, it } from 'mocha';
import * as admin from '../src/admin.ts';
import * as commons from '../src/commons.ts';
import * as connect from '../src/connect.ts';
import * as market from '../src/market.ts';
import * as pets from '../src/pets.ts';
import { announce } from '../src/world.ts';
import { load } from '../src/store.ts';
import { FakeServer } from './fake.ts';

const HOOK = 'https://discord.com/api/webhooks/123456/abcdefghij';
let server: FakeServer, ann: string, bo: string, id: string;
const a = () => server.call(ann);
const b = () => server.call(bo);
const sam = () => {
  const who = server.call(server.player('sam'));
  server.admins.push('dev:sam');
  return who;
};
const sentTo = (part: string) => server.asked.filter((r) => r.url.includes(part));

beforeEach(() => {
  server = new FakeServer();
  Object.assign(server, { hmacSha256Hash: (text: string, key: string) => createHmac('sha256', key).update(text).digest().buffer });
  ann = server.player('ann');
  bo = server.player('bo');
  id = pets.create(a(), { name: 'Birch' }).id;
});

describe('news leaving the game', () => {
  const pet = () => load(a(), id).pet;
  beforeEach(() => { server.env.AI_KEY_SECRET = 'k'.repeat(32); });

  it('posts to a chat its owner connected, and stops when they disconnect', () => {
    assert.deepEqual(connect.connect(a(), { url: HOOK }), { chat: 'discord' });
    connect.tell(a(), pet());
    assert.match(sentTo('discord')[0]?.body ?? '', /Birch was born/);
    assert.deepEqual(connect.connect(a(), {}), {});
    connect.tell(a(), pet());
    assert.equal(sentTo('discord').length, 1);
  });
  it('signs what it sends to the server owner, and carries on when a receiver is down', () => {
    Object.assign(server.env, { EVENTS_URL: 'https://events.test/in', EVENTS_SECRET: 's' });
    connect.tell(a(), pet());
    const [sent] = sentTo('events.test');
    assert.equal(sent?.headers['X-AIWorld-Signature'], 'sha256=' + createHmac('sha256', 's').update(sent?.body ?? '').digest('hex'));
    server.httpRequest = () => { throw Error('down'); };
    assert.doesNotThrow(() => { connect.tell(a(), pet()); });
  });
  it('says nothing when nothing has just happened, or chats are not set up', () => {
    connect.connect(a(), { url: HOOK });
    connect.tell(server.call(ann, Date.UTC(2027, 0, 2)), pet());
    delete server.env.AI_KEY_SECRET;
    connect.tell(a(), pet());
    assert.equal(server.asked.length, 0);
    assert.throws(() => connect.connect(a(), { url: HOOK }), /not set up/);
  });
  it('shows a character in a block world only when a bridge is set up and guardians agreed', () => {
    const shown = pet();
    announce(a(), shown, 'Hello');
    Object.assign(server.env, { BRIDGE_URL: 'http://bridge', BRIDGE_TOKEN: 't' });
    announce(a(), shown, 'Hello');
    assert.equal(server.asked.length, 0);
    shown.settings.blockWorld = true;
    announce(a(), shown, 'x'.repeat(300));
    assert.deepEqual(sentTo('bridge').map((r) => (JSON.parse(r.body) as { type: string }).type), ['show', 'say']);
    assert.equal((JSON.parse(sentTo('bridge')[1]?.body ?? '{}') as { text: string }).text.length, 200);
    announce(a(), shown);
    assert.equal(server.asked.length, 3);
    server.httpRequest = () => { throw Error('down'); };
    assert.doesNotThrow(() => { announce(a(), shown); });
  });
});

describe('shared records that move coins', () => {
  const add = (call: ReturnType<typeof a>, collection: string, fields: Record<string, string | number>) =>
    commons.change(call, { collection, move: 'add', fields }).entries[0]?.id ?? '';

  it('charges a builder, and never for a key', () => {
    add(a(), 'projects', { name: 'Flag', what: 'flag', x: 1, z: 1 });
    assert.equal(server.wallets.get(ann), 45);
    assert.throws(() => add(server.call(ann, Date.UTC(2027, 0, 1), true), 'projects', { name: 'Flag', what: 'flag', x: 2, z: 2 }), /only a person/);
  });
  it('pays a contributor once staff have verified what they did', () => {
    const entry = add(a(), 'contributions', { kind: 'code', body: 'Fixed a bug.', amount: 10, show: 'yes' });
    commons.change(sam(), { collection: 'contributions', move: 'verify', id: entry });
    assert.equal(server.wallets.get(ann), 60);
    assert.equal(commons.list(a(), { collection: 'contributions', search: 'bug' }).entries.length, 1);
    assert.equal(commons.exported(a()).contributions?.length, 1);
    commons.erase(a());
    assert.equal(commons.exported(a()).contributions, undefined);
  });
});

describe('the market’s own moves', () => {
  const act = (call: ReturnType<typeof a>, move: string, more: object = {}) => market.change(call, { move, ...more });

  it('sells goods from the shop and uses them on a character', () => {
    const item = Object.keys(market.list(a()).bag)[0] ?? 'toy';
    const coins = act(a(), 'buy', { item }).coins;
    assert.ok(coins < 50);
    assert.equal(act(a(), 'use', { item, petId: id }).bag[item], 0);
    assert.throws(() => act(a(), 'use', { item, petId: id }), /not enough/);
  });
  it('takes a job from offer to review, and keeps a profile', () => {
    const job = act(a(), 'post', { fields: { title: 'Sweep', give: { coins: 5 } } }).listings[0]?.id ?? '';
    act(b(), 'profile', { fields: { headline: 'Sweeper', skills: 'brooms' } });
    assert.equal(act(b(), 'apply', { id: job, note: 'Me.', petId: pets.create(b(), { name: 'Moss' }).id }).listings[0]?.proposals.length, 1);
    assert.equal(market.list(a()).listings[0]?.proposals[0]?.profile?.headline, 'Sweeper');
    assert.equal(market.waiting(a()), 1);
    act(a(), 'hire', { id: job, applicant: 'bo' });
    act(b(), 'submit', { id: job, work: 'Swept.' });
    act(a(), 'accept', { id: job });
    assert.equal(server.wallets.get(bo), 55);
    act(a(), 'review', { id: job, stars: 5 });
    assert.equal(market.list(b()).profile.stars, 5);
    assert.equal(market.exported(b()).listings.length, 1);
    market.erase(b());
    assert.equal(market.list(a()).listings[0]?.worker, '');
  });
  it('refuses real money and payment moves until a provider is set up', () => {
    assert.throws(() => act(a(), 'post', { fields: { title: 'Paid', cents: 500, currency: 'cad' } }), /not set up/);
    assert.throws(() => act(a(), 'payouts'), /not set up/);
    assert.throws(() => act(a(), 'pay', { id: 'none' }), /nothing to pay/);
    assert.throws(() => act(a(), 'paid', { id: 'none' }), /no such listing/);
    assert.throws(() => act(server.call(ann, Date.UTC(2027, 0, 1), true), 'buy', { item: 'toy' }), /only a person/);
  });
});

describe('a character lending a hand on the server', () => {
  it('writes the build along with the character, once', () => {
    commons.change(a(), { collection: 'projects', move: 'add', fields: { name: 'Well', what: 'fountain', x: 0, z: 0 } });
    const other = pets.create(b(), { name: 'Bramble' });
    const { pet } = load(b(), other.id);
    pet.doing = 'explore';
    pet.settings.builds = true;
    assert.equal(commons.lend(b(), pet).length, 1);
    assert.deepEqual(commons.lend(b(), { ...pet, settings: { ...pet.settings, builds: false } }), []);
  });
});

describe('the loop totals with nothing stored', () => {
  it('are nought, even when storage answers without a list', () => {
    Object.assign(server, { storageList: () => ({ objects: [{ value: {} }] }) });
    assert.deepEqual(admin.overview(sam()).loop, { characters: 0, thoughts: 0, tokens: 0 });
    Object.assign(server, { storageList: () => ({}) });
    assert.deepEqual(admin.overview(sam()).loop, { characters: 0, thoughts: 0, tokens: 0 });
  });
});
