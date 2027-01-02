import { describe, it, beforeEach } from 'mocha';
import assert from 'node:assert/strict';
import * as ai from '../src/ai.ts';
import { erase, exportData } from '../src/account.ts';
import * as family from '../src/family.ts';
import * as pets from '../src/pets.ts';
import * as social from '../src/social.ts';
import { me } from '../src/me.ts';
import { TOWN_VISITS } from '../src/store.ts';
import { handle } from '../src/handle.ts';
import { confirmToken, welcome } from '../src/auth.ts';
import { befriend as makeFriends, FakeServer, household } from './fake.ts';

let server: FakeServer, ann: string, bo: string, id: string;
const a = () => server.call(ann);
const b = () => server.call(bo);
const befriend = () => { makeFriends(server, ann, bo); };

beforeEach(() => {
  ({ server, ann, bo, id } = household());
});

describe('own pet', () => {
  it('appears on the owner’s screen with coins and a friend code', () => {
    const mine = me(a());
    assert.equal(mine.username, 'ann');
    assert.equal(mine.coins, 50);
    assert.deepEqual(mine.pets.map((p) => p.name), ['Birch']);
  });
  it('is limited to three', () => {
    pets.create(a(), { name: 'Two' });
    pets.create(a(), { name: 'Three' });
    assert.throws(() => pets.create(a(), { name: 'Four' }), { message: 'at most three pets' });
  });
  it('earns the daily coins and points only when opted in', () => {
    assert.equal(pets.care(a(), { petId: id, action: 'play' }).coins, 5);
    assert.deepEqual(me(a()).board, []);
    social.setPrefs(a(), { leaderboard: true });
    pets.care(a(), { petId: id, action: 'teach' });
    assert.deepEqual(me(a()).board, [{ username: 'ann', score: 3, scripted: false }]);
    social.setPrefs(a(), { leaderboard: false });
    assert.deepEqual(me(a()).board, []);
  });
  it('charges the wallet all or nothing, or the purse', () => {
    pets.buy(a(), { petId: id, item: 'toy' });
    pets.buy(a(), { petId: id, item: 'toy' });
    assert.throws(() => pets.buy(a(), { petId: id, item: 'toy' }), { message: 'not enough coins' });
    assert.equal(me(a()).coins, 0);
    assert.throws(() => pets.buy(a(), { petId: id, item: 'treat', from: 'purse' }), { message: 'not enough coins in the purse' });
  });
  it('works only at the right life stage', () => {
    assert.throws(() => pets.work(a(), { petId: id, job: 'chores' }), { message: 'wrong life stage for this job' });
    const later = server.call(ann, Date.UTC(2027, 0, 5));
    assert.equal(pets.work(later, { petId: id, job: 'chores' }).pay, 5);
  });
  it('rejects a missing or unknown pet', () => {
    assert.throws(() => pets.care(a(), {}), { message: 'petId is required' });
    assert.throws(() => pets.care(a(), { petId: 'nope', action: 'play' }), { message: 'no such pet' });
  });
});

describe('a character’s own loop', () => {
  it('is paced by a guardian and reports where they are and what it used', () => {
    assert.deepEqual(pets.live(a(), { petId: id, doing: 'eat' }).pace, { thoughtsPerHour: 60, memoryBytes: 65536, notes: '' });
    const set = pets.mind(a(), { petId: id, thoughtsPerHour: 5, memoryBytes: 8192, notes: 'Likes rain.' });
    assert.equal(set.pace?.notes, 'Likes rain.');
    const later = server.call(ann, Date.UTC(2027, 0, 1, 2));
    const now = pets.live(later, { petId: id, doing: 'rest', used: { inputTokens: 7, outputTokens: 1 } });
    assert.equal(now.at, 'lodge');
    assert.deepEqual([now.loop?.[0]?.actions, now.loop?.[0]?.thoughts, now.loop?.[0]?.inputTokens], [2, 1, 7]);
    assert.throws(() => pets.mind(b(), { petId: id, thoughtsPerHour: 5, memoryBytes: 8192, notes: '' }), { message: 'you are not a guardian' });
  });
});

describe('the ground around places', () => {
  it('wears as everyone’s characters spend time there', () => {
    assert.deepEqual(me(a()).trodden, {});
    pets.live(a(), { petId: id, doing: 'play' });
    pets.live(server.call(ann, Date.UTC(2027, 0, 1, 2)), { petId: id, doing: 'rest' });
    const counted = () => server.storageRead([TOWN_VISITS])[0]?.value;
    assert.deepEqual(counted(), { pond: 1 });
    pets.stop(server.call(ann, Date.UTC(2027, 0, 1, 2) + 1000), { petId: id });
    assert.deepEqual(counted(), { pond: 1 }, 'cut short, so the lodge is no more trodden');
    pets.live(server.call(ann, Date.UTC(2027, 0, 1, 5)), { petId: id, doing: 'rest' });
    pets.live(server.call(ann, Date.UTC(2027, 0, 1, 8)), { petId: id, doing: 'wait' });
    assert.deepEqual(counted(), { pond: 1, lodge: 1 });
    server.storageWrite([{ ...TOWN_VISITS, value: { pond: 120, lodge: 1 } }]);
    assert.deepEqual(me(b()).trodden, { pond: 2, lodge: 0 });
  });
});

describe('other people', () => {
  it('see nothing until friends and visits are on', () => {
    assert.throws(() => social.get(b(), { petId: id }), { message: 'no such pet' });
    assert.deepEqual(social.petsOf(b(), { username: 'ann' }).pets, []);
    befriend();
    assert.equal(pets.setting(a(), { petId: id, key: 'visits', value: 'friends' }).applied, true);
    const seen = social.petsOf(b(), { username: 'ann' }).pets[0];
    assert.equal(seen?.name, 'Birch');
    assert.equal(seen.purse, undefined);
    assert.equal(social.visit(b(), { petId: id }).counted, true);
    assert.equal(social.visit(b(), { petId: id }).counted, false);
  });
  it('can gesture and meet when both homes allow it', () => {
    befriend();
    const other = pets.create(b(), { name: 'Moss' }).id;
    assert.throws(() => social.gesture(b(), { petId: id, gesture: 'wave' }), { message: 'gestures are not open to you' });
    pets.setting(a(), { petId: id, key: 'gestures', value: true });
    assert.equal(social.gesture(b(), { petId: id, gesture: 'wave' }).counted, true);
    pets.setting(a(), { petId: id, key: 'meet', value: true });
    pets.setting(b(), { petId: other, key: 'meet', value: true });
    assert.equal(social.meet(a(), { petId: id, otherPetId: other }).counted, true);
    assert.equal(social.meet(a(), { petId: id, otherPetId: other }).counted, false);
    assert.throws(() => social.meet(b(), { petId: id, otherPetId: other }), { message: 'you are not a guardian' });
  });
  it('are shut out when blocked, and can be removed', () => {
    befriend();
    pets.setting(a(), { petId: id, key: 'visits', value: 'anyone' });
    social.blockFriend(a(), { username: 'bo' });
    assert.throws(() => social.get(b(), { petId: id }), { message: 'no such pet' });
    social.removeFriend(a(), { username: 'bo' });
    assert.equal(social.get(b(), { petId: id }).name, 'Birch');
  });
  it('cannot be added by a wrong name or by yourself', () => {
    assert.throws(() => social.addFriend(a(), { username: 'nobody' }), { message: 'no such user' });
    assert.throws(() => social.addFriend(a(), {}), { message: 'no such user' });
    assert.throws(() => social.addFriend(a(), { username: 'ann' }), { message: 'that is you' });
  });
});

describe('sharing a pet', () => {
  it('needs friendship, an invitation and acceptance, and can be left', () => {
    assert.throws(() => family.invite(a(), { petId: id, username: 'bo', share: 0.4 }), { message: 'add each other as friends first' });
    befriend();
    family.invite(a(), { petId: id, username: 'bo', share: 0.4, arrangement: 'co-parents' });
    assert.deepEqual(me(b()).invites, [{ petId: id, petName: 'Birch', from: 'ann' }]);
    assert.deepEqual(family.accept(b(), { petId: id }).guardians?.map((g) => g.share), [0.6, 0.4]);
    assert.deepEqual(me(b()).invites, []);
    family.leave(b(), { petId: id });
    assert.deepEqual(me(b()).pets, []);
  });
  it('refuses a blocked guest', () => {
    befriend();
    family.invite(a(), { petId: id, username: 'bo', share: 0.4 });
    social.blockFriend(a(), { username: 'bo' });
    assert.throws(() => family.accept(b(), { petId: id }), { message: 'no invitation' });
  });
});

describe('stopping a character', () => {
  const at = (seconds: number, who = ann) => server.call(who, Date.UTC(2027, 0, 1, 0, 0, seconds));

  it('keeps the share of the effects the time earned, once', () => {
    const before = pets.live(a(), { petId: id, doing: 'eat' }).needs?.food ?? 0;
    const after = pets.stop(at(100), { petId: id });
    assert.equal(after.needs?.food, before + 5);
    assert.deepEqual([after.doing, after.busyUntil], [undefined, undefined]);
    assert.throws(() => pets.stop(at(101), { petId: id }), { message: 'nothing to stop' });
  });
  it('is refused to someone who is not a guardian, and saves nothing', () => {
    pets.live(a(), { petId: id, doing: 'eat' });
    assert.throws(() => pets.stop(at(100, bo), { petId: id }), { message: 'you are not a guardian' });
    assert.equal(pets.stop(at(100), { petId: id }).doing, undefined);
  });
});

describe('leaderboard', () => {
  it('shows your own row below the top ten', () => {
    for (let i = 0; i < 12; i++) server.leaderboardRecordWrite('', server.player(`p${i}`), '', 100 + i);
    social.setPrefs(a(), { leaderboard: true });
    pets.care(a(), { petId: id, action: 'play' });
    const board = me(a()).board;
    assert.equal(board.length, 11);
    assert.equal(board[10]?.username, 'ann');
  });
});

describe('the call wrapper', () => {
  const lines: string[] = [];
  const logger = { withFields: () => logger, debug: (m: string) => lines.push('debug ' + m), warn: (m: string) => lines.push('warn ' + m), error: (m: string) => lines.push('error ' + m) };
  const host = (userId: string) => ({ ctx: { userId, env: {} } as unknown as nkruntime.Context, logger: logger as unknown as nkruntime.Logger, nk: server as unknown as nkruntime.Nakama });

  it('refuses the signed out, logs success and failure, and never logs the payload', () => {
    assert.throws(() => handle('x', host(''), '', () => 1), { message: 'sign in first' });
    assert.equal(handle('x', host(ann), '{"secret":1}', (_call, req) => req), '{"secret":1}');
    assert.equal(handle('x', host(ann), '', () => 1), '1');
    assert.throws(() => handle('x', host(ann), '', () => { throw new Error('no'); }), { message: 'no' });
    assert.deepEqual(lines.map((l) => l.split(' ')[0]), ['debug', 'debug', 'warn']);
    assert.equal(lines.join().includes('secret'), false);
    assert.throws(() => handle('x', host(ann), '', () => { throw new TypeError('broken'); }), TypeError);
    assert.equal(lines.at(-1)?.split(' ')[0], 'error');
  });
});

describe('sign-in hooks', () => {
  const ctx = { userId: 'u', env: { IDENTITY_USERINFO: 'https://identity/userinfo' } } as unknown as nkruntime.Context;
  const answering = (code: number, body: string) => ({ httpRequest: () => ({ code, body }) }) as unknown as nkruntime.Nakama;
  const data = (token?: string) => ({ account: { id: 'client', vars: token ? { token } : {} }, username: 'x' }) as unknown as nkruntime.AuthenticateCustomRequest;

  it('takes the identity from the identity server, not the client', () => {
    const out = confirmToken(ctx, answering(200, '{"sub":"dev:ann"}'), data('t'));
    assert.equal(out.account?.id, 'dev:ann');
    assert.deepEqual(out.account.vars, {});
  });
  it('rejects a missing, refused or malformed token', () => {
    assert.throws(() => confirmToken(ctx, answering(200, '{}'), data()), { message: 'sign in through the gateway' });
    assert.throws(() => confirmToken(ctx, answering(401, ''), data('t')), { message: 'sign-in was not accepted' });
    assert.throws(() => confirmToken(ctx, answering(200, '{"sub":"no spaces allowed"}'), data('t')), { message: 'sign-in was not accepted' });
    assert.throws(() => confirmToken(ctx, answering(200, '{}'), data('t')), { message: 'sign-in was not accepted' });
  });
  it('welcomes only new accounts', () => {
    const given: string[] = [];
    const nk = { walletUpdate: (id: string) => given.push(id) } as unknown as nkruntime.Nakama;
    welcome(ctx, nk, false);
    welcome(ctx, nk, true);
    assert.deepEqual(given, ['u']);
  });
});

describe('what a character is told and what they notice', () => {
  const talk = (call: typeof a, message: string) => ai.talk(call(), { petId: id, message });
  const heard = (call: typeof a) => social.get(call(), { petId: id }).heard;
  it('keeps your last few words for a day, for you only', () => {
    server.env.AI_URL = 'http://m/v1';
    server.env.AI_MODEL = 'm';
    for (const words of ['one', 'two', 'three', 'four']) talk(a, words);
    assert.deepEqual(heard(a), ['two', 'three', 'four']);
    befriend();
    family.invite(a(), { petId: id, username: 'bo', share: 0.5, arrangement: 'couple' });
    family.accept(b(), { petId: id });
    assert.deepEqual(heard(b), []);
    talk(b, 'mine');
    assert.deepEqual(heard(b), ['mine']);
    const later = { ...a(), now: Date.now() + 25 * 3_600_000 };
    assert.deepEqual(social.get(later, { petId: id }).heard, []);
    assert.deepEqual(exportData(b()).pets.map((p) => (p as { heard: { text: string }[] }).heard.map((h) => h.text)), [['mine']]);
    erase(b(), { confirm: 'bo' });
    assert.ok(!JSON.stringify(social.get(a(), { petId: id })).includes('mine'));
  });
  it('tells you where your other characters are, and strangers nothing', () => {
    const other = pets.create(a(), { name: 'Moss' }).id;
    pets.live(a(), { petId: other, doing: 'play' });
    assert.deepEqual(social.get(a(), { petId: id }).nearby, [{ name: 'Moss', at: 'pond' }]);
  });
  it('drops what they were doing when a guardian asks for something else, without counting it as their use', () => {
    // Nothing under way yet: it simply starts.
    assert.equal(pets.live(a(), { petId: pets.create(a(), { name: 'Fern' }).id, doing: 'wait', instead: true }).doing, 'wait');
    pets.live(a(), { petId: id, doing: 'explore' });
    assert.throws(() => pets.live(a(), { petId: id, doing: 'eat' }), { message: 'still busy' });
    const changed = pets.live(a(), { petId: id, doing: 'eat', instead: true });
    assert.equal(changed.doing, 'eat');
    assert.equal(changed.loop?.[0]?.actions, 1);
    assert.equal(pets.live({ ...a(), now: Date.now() + 3_600_000 }, { petId: id, doing: 'rest', instead: true }).doing, 'rest');
  });
});
