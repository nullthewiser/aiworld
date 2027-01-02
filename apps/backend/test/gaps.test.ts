// What the server does when Nakama leaves a field out, and other paths the feature tests do not reach.
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'mocha';
import * as admin from '../src/admin.ts';
import * as ai from '../src/ai.ts';
import * as edge from '../src/edge.ts';
import * as family from '../src/family.ts';
import * as pets from '../src/pets.ts';
import * as social from '../src/social.ts';
import * as usage from '../src/usage.ts';
import { confirmToken } from '../src/auth.ts';
import { handle } from '../src/handle.ts';
import { me } from '../src/me.ts';
import { friendsOf, petIdsOf, score } from '../src/store.ts';
import { FakeServer } from './fake.ts';

let server: FakeServer, root: string, ann: string, bo: string;
const as = (id: string, now?: number) => server.call(id, now);

beforeEach(() => {
  server = new FakeServer();
  [root, ann, bo] = [server.player('root'), server.player('ann'), server.player('bo')];
  server.admins.push('dev:root');
});

const logger = () => {
  const said: string[] = [];
  const log = { debug: () => undefined, warn: (_f: string, ...a: unknown[]) => { said.push(String(a.at(-1))); } };
  return { said, logger: { withFields: () => log } as unknown as nkruntime.Logger };
};

describe('the one path every call takes', () => {
  it('logs the reason even when what was thrown is not an error', () => {
    const { said, logger: log } = logger();
    const ctx = { userId: ann, env: {} } as unknown as nkruntime.Context;
    const run = () => handle('me', { ctx, logger: log, nk: server as unknown as nkruntime.Nakama }, '', () => { throw 'plain words' as unknown as Error; });
    assert.throws(run, (error) => error === 'plain words');
    assert.deepEqual(said, ['plain words']);
  });
  it('marks accounts that play through a key', () => {
    const { logger: log } = logger();
    const ctx = { userId: ann, username: 'ann', env: {}, vars: { via: 'key' } } as unknown as nkruntime.Context;
    handle('me', { ctx, logger: log, nk: server as unknown as nkruntime.Nakama }, '', me);
    assert.equal(server.storageRead([{ collection: 'flags', key: 'script', userId: ann }]).length, 1);
  });
});

describe('when Nakama leaves fields out', () => {
  const bare = () => {
    const call = as(ann);
    const nk = {
      storageList: () => ({}), friendsList: () => ({}), accountGetId: () => ({ wallet: {} }), usersGetId: () => [],
      leaderboardRecordsList: () => ({}), storageRead: () => [],
    } as unknown as nkruntime.Nakama;
    return { ...call, nk };
  };
  it('shows an empty screen rather than failing', () => {
    const mine = me(bare());
    assert.deepEqual([mine.coins, mine.pets, mine.invites, mine.friends, mine.board], [0, [], [], [], []]);
    assert.deepEqual(petIdsOf(bare(), ann), []);
    assert.deepEqual(friendsOf(bare(), ann), []);
    assert.deepEqual(usage.history(bare(), 7), []);
  });
  it('fills in blanks for friends', () => {
    const call = { ...as(ann) };
    call.nk = Object.assign(server, { friendsList: () => ({ friends: [{}] }) }) as unknown as nkruntime.Nakama;
    assert.deepEqual(me(call).friends, [{ userId: '', username: '', state: 0 }]);
  });
  it('lists staff and ban requests whose account has gone', () => {
    social.setPrefs(as(ann), { leaderboard: false });
    server.storageWrite([
      { collection: 'staff', key: 'gone', userId: '00000000-0000-0000-0000-000000000000', value: { role: 'moderator' } },
      { collection: 'sanctions', key: 'gone', userId: '00000000-0000-0000-0000-000000000000', value: { banRequestedBy: 'also-gone', banned: false, until: 0 } },
    ]);
    const seen = admin.overview(as(root));
    assert.deepEqual(seen.staff, [{ username: '', role: 'moderator' }]);
    assert.deepEqual(seen.banRequests, [{ username: '', by: '', reason: '' }]);
    const empty = as(root);
    empty.nk = Object.assign(server, { storageList: () => ({}) }) as unknown as nkruntime.Nakama;
    assert.deepEqual(admin.overview(empty).audit, []);
  });
});

describe('remaining rules', () => {
  it('gives moderators a shorter suspension limit than admins, and notes read-only mode', () => {
    admin.setRole(as(root), { username: 'bo', role: 'moderator' });
    assert.throws(() => admin.suspend(as(bo), { username: 'ann', hours: 100000, reason: 'x' }), /between/);
    admin.suspend(as(root), { username: 'ann', hours: 100, reason: 'x' });
    admin.setSite(as(root), { announcement: 'quiet night', readOnly: false });
    assert.ok(admin.overview(as(root)).audit.some((e) => e.action === 'site updated'));
  });
  it('remembers only that a key was used at sign-in', () => {
    const data = { account: { id: 'x', vars: { token: 't' } } } as unknown as nkruntime.AuthenticateCustomRequest;
    const nk = { httpRequest: () => ({ code: 200, body: JSON.stringify({ sub: 'dev:ann', via: 'key' }) }) } as unknown as nkruntime.Nakama;
    const out = confirmToken({ env: { IDENTITY_USERINFO: 'http://id' } } as unknown as nkruntime.Context, nk, data);
    assert.deepEqual(out.account?.vars, { via: 'key' });
    assert.deepEqual(confirmToken({ env: { IDENTITY_USERINFO: 'http://id' } } as unknown as nkruntime.Context, { httpRequest: () => ({ code: 200, body: JSON.stringify({ sub: 'dev:ann', via: 'key', may: 'care' }) }) } as unknown as nkruntime.Nakama, { account: { id: 'x', vars: { token: 't' } } }).account?.vars, { via: 'key', may: 'care' });
  });
  it('copes with a Cloudflare answer that has no level', () => {
    const call = as(root);
    call.env = { CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ZONE_ID: 'z' };
    call.nk = Object.assign(server, { httpRequest: () => ({ code: 200, body: JSON.stringify({ success: true }) }) }) as unknown as nkruntime.Nakama;
    assert.deepEqual(edge.status(call), { connected: true, securityLevel: '' });
  });
  it('tells a hungry character’s model so', () => {
    const { id } = pets.create(as(ann), { name: 'Birch' });
    Object.assign(server.env, { AI_URL: 'http://model/v1', AI_MODEL: 'local', AI_KEY_SECRET: 'k'.repeat(64) });
    ai.talk(as(ann, Date.UTC(2027, 0, 5)), { petId: id, message: 'hi' });
    assert.ok(server.asked[0]?.body.includes('You are low on food'));
  });
  it('buys from the purse without touching the wallet, and scores nothing for nothing', () => {
    const { id } = pets.create(as(ann), { name: 'Birch' });
    const [stored] = server.storageRead([{ collection: 'pets', key: id, userId: '00000000-0000-0000-0000-000000000000' }]);
    server.storageWrite([{ collection: 'pets', key: id, userId: '00000000-0000-0000-0000-000000000000', value: { ...stored.value, purse: 100 } }]);
    const wallet = server.wallets.get(ann);
    assert.equal(pets.buy(as(ann), { petId: id, item: 'toy', from: 'purse' }).price, 0);
    assert.equal(server.wallets.get(ann), wallet);
    assert.throws(() => pets.buy(as(ann), { petId: id }), /unknown item/);
    score(as(ann), 0);
    assert.equal(server.scores.size, 0);
  });
  it('asks for nothing it was not given', () => {
    const { id } = pets.create(as(ann), { name: 'Birch' });
    assert.throws(() => family.invite(as(ann), { petId: id }), Error);
    usage.add(as(ann), 'own', { calls: undefined });
    assert.equal(usage.today(as(ann), 'own').calls, 0);
  });
});
