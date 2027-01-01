// Runs against a real Nakama server: npm run test:backend
import { describe, it, before } from 'mocha';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client, type Session } from '@heroiclabs/nakama-js';
import type { Rpc } from '@creature/domain';

const url = new URL(process.env.NAKAMA_URL ?? 'http://127.0.0.1:7350');
const client = new Client(process.env.NAKAMA_SERVER_KEY ?? 'defaultkey', url.hostname, url.port, url.protocol === 'https:');
const signIn = () => client.authenticateDevice(randomUUID(), true);
const rpc = async <K extends keyof Rpc>(s: Session, id: K, body: Rpc[K]['in']) => (await client.rpc(s, id, body)).payload as Rpc[K]['out'];
/** A field the server always sends, though the client library calls it optional. */
const sent = (value: string | undefined): string => {
  if (!value) throw new Error('missing from the server');
  return value;
};
const coins = async (s: Session) => (JSON.parse((await client.getAccount(s)).wallet ?? '{}') as { coins: number }).coins;

describe('backend (live)', function () {
  this.timeout(30_000);
  let ann: Session, bo: Session, id: string;
  before(async () => { ann = await signIn(); bo = await signIn(); });

  it('welcomes a new player and creates a pet', async () => {
    assert.equal(await coins(ann), 50);
    const pet = await rpc(ann, 'pet_create', { name: 'Birch' });
    id = pet.id;
    assert.equal(pet.stage, 'baby');
  });
  it('is private by default', async () => {
    await assert.rejects(rpc(bo, 'pet_get', { petId: id }));
    await assert.rejects(rpc(bo, 'pet_visit', { petId: id }));
    await assert.rejects(rpc(ann, 'pet_invite', { petId: id, username: sent(bo.username), share: 0.4, arrangement: 'co-parents' }));
  });
  it('has open chat switched off', async () => {
    const socket = client.createSocket(false, false);
    await socket.connect(ann, false);
    await assert.rejects(socket.joinChat('lobby', 1, false, false));
    socket.disconnect(false);
  });
  it('awards points once per capped action and shows an opted-in player', async () => {
    await rpc(ann, 'prefs_set', { leaderboard: true });
    const first = await rpc(ann, 'pet_care', { petId: id, action: 'play' });
    assert.equal(first.points, 2);
    assert.equal(first.coins, 5);
    const board = await client.listLeaderboardRecords(ann, 'care_points', [sent(ann.user_id)]);
    assert.equal(Number(board.owner_records?.[0]?.score), 2);
  });
  it('lets a friend in only after visits are turned on', async () => {
    await client.addFriends(ann, [sent(bo.user_id)]);
    await client.addFriends(bo, [sent(ann.user_id)]);
    await assert.rejects(rpc(bo, 'pet_visit', { petId: id }));
    await rpc(ann, 'pet_setting', { petId: id, key: 'visits', value: 'friends' });
    assert.equal((await rpc(bo, 'pet_get', { petId: id })).purse, undefined);
    assert.equal((await rpc(bo, 'pet_visit', { petId: id })).counted, true);
    await assert.rejects(rpc(bo, 'pet_care', { petId: id, action: 'scold' }));
  });
  it('shares custody only after the other person accepts', async () => {
    await rpc(ann, 'pet_invite', { petId: id, username: sent(bo.username), share: 0.4, arrangement: 'co-parents' });
    const pet = await rpc(bo, 'pet_accept', { petId: id });
    assert.deepEqual(pet.guardians?.map((g) => g.share), [0.6, 0.4]);
  });
  it('charges the wallet all or nothing', async () => {
    await rpc(ann, 'shop_buy', { petId: id, item: 'toy' });
    await rpc(ann, 'shop_buy', { petId: id, item: 'toy' });
    const before = await coins(ann);
    assert.equal(before, 5);
    await assert.rejects(rpc(ann, 'shop_buy', { petId: id, item: 'toy' }));
    assert.equal(await coins(ann), 5);
  });
});

describe('blocking (live)', function () {
  this.timeout(30_000);
  it('shuts out a blocked person even when visits are open', async () => {
    const owner = await signIn(), other = await signIn();
    const pet = await rpc(owner, 'pet_create', { name: 'Moss', design: { kind: 'person', environment: false } });
    await rpc(owner, 'pet_setting', { petId: pet.id, key: 'visits', value: 'anyone' });
    await rpc(other, 'pet_get', { petId: pet.id });
    await client.blockFriends(owner, [sent(other.user_id)]);
    await assert.rejects(rpc(other, 'pet_get', { petId: pet.id }));
  });
});

describe('custom sign-in (live)', () => {
  it('is refused without a token from the identity server', async () => {
    await assert.rejects(client.authenticateCustom('dev:someone-else', true));
    await assert.rejects(client.authenticateCustom('dev:someone-else', true, undefined, { token: 'made-up' }));
  });
});
