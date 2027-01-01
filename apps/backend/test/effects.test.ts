// What a call leaves behind, and the exact edges of its limits. The reply alone can look right while nothing was saved.
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'mocha';
import * as game from '../../../packages/domain/src/index.ts';
import { erase, exportData } from '../src/account.ts';
import * as ai from '../src/ai.ts';
import * as family from '../src/family.ts';
import * as pets from '../src/pets.ts';
import { complete, secretKey, type Provider } from '../src/provider.ts';
import * as social from '../src/social.ts';
import { record } from '../src/staff.ts';
import { load, petWrite, type Call } from '../src/store.ts';
import { FakeServer } from './fake.ts';

const NOON = Date.UTC(2027, 0, 1, 12);
let server: FakeServer, ann: string, bo: string, id: string;
const at = (now: number, who = ann) => server.call(who, now);
const a = () => at(NOON);
const b = () => at(NOON, bo);
const saved = (petId = id) => load(a(), petId).pet;
const change = (edit: (pet: game.Pet) => void, petId = id) => {
  const { pet, version } = load(a(), petId);
  edit(pet);
  server.storageWrite([petWrite(pet, version)]);
};
const befriend = () => {
  social.addFriend(a(), { username: 'bo' });
  social.addFriend(b(), { username: 'ann' });
};
const share = () => {
  befriend();
  family.invite(a(), { petId: id, username: 'bo', share: 0.4, arrangement: 'co-parents' });
  family.accept(b(), { petId: id });
};

beforeEach(() => {
  server = new FakeServer();
  ann = server.player('ann');
  bo = server.player('bo');
  id = pets.create(a(), { name: 'Birch' }).id;
});

describe('what a guardian does is kept', () => {
  it('saves care and pays the daily coins into the wallet', () => {
    change((p) => { p.needs.joy = 50; });
    pets.care(a(), { petId: id, action: 'play' });
    assert.ok(saved().needs.joy > 50);
    assert.equal(server.wallets.get(ann), 55);
  });
  it('saves pay, purchases and what they cost', () => {
    const grown = Date.UTC(2027, 0, 5);
    const { pay } = pets.work(at(grown), { petId: id, job: 'chores' });
    assert.equal(saved().purse, pay);
    const { price } = pets.buy(at(grown), { petId: id, item: 'toy' });
    assert.equal(server.wallets.get(ann), 50 - price);
    assert.ok(saved().updatedAt >= grown);
  });
  it('saves what they are doing, their pace and their settings', () => {
    pets.live(a(), { petId: id, doing: 'eat' });
    assert.equal(saved().doing, 'eat');
    pets.mind(a(), { petId: id, thoughtsPerHour: 5, memoryBytes: 8192, notes: 'Likes rain.' });
    assert.equal(saved().pace?.notes, 'Likes rain.');
    pets.setting(a(), { petId: id, key: 'visits', value: 'friends' });
    assert.equal(saved().settings.visits, 'friends');
  });
});

describe('what others do is kept, once', () => {
  beforeEach(() => {
    befriend();
    pets.setting(a(), { petId: id, key: 'visits', value: 'friends' });
    pets.setting(a(), { petId: id, key: 'gestures', value: true });
  });
  it('saves a visit and scores it for a visitor who opted in, only when it counts', () => {
    social.setPrefs(b(), { leaderboard: true });
    social.visit(b(), { petId: id });
    assert.ok('visit:' + bo in saved().seen);
    assert.equal(server.scores.get(bo), 1);
    social.visit(b(), { petId: id });
    assert.equal(server.scores.get(bo), 1);
  });
  it('saves a gesture', () => {
    social.gesture(b(), { petId: id, gesture: 'wave' });
    assert.ok('gesture:' + bo in saved().seen);
  });
  it('saves a meeting on both characters', () => {
    const other = pets.create(b(), { name: 'Moss' }).id;
    pets.setting(a(), { petId: id, key: 'meet', value: true });
    pets.setting(b(), { petId: other, key: 'meet', value: true });
    social.meet(a(), { petId: id, otherPetId: other });
    assert.ok('meet:' + other in saved().seen);
    assert.ok('meet:' + id in saved(other).seen);
  });
  it('refuses a meeting when the other home has blocked any one of the guardians', () => {
    const other = pets.create(b(), { name: 'Moss' }).id;
    const cy = server.player('cy');
    change((p) => { p.guardians.push({ userId: cy, share: 0.5, joinedAt: NOON, days: [] }); });
    pets.setting(b(), { petId: other, key: 'meet', value: true });
    change((p) => { p.settings.meet = true; });
    social.blockFriend(b(), { username: 'cy' });
    assert.throws(() => social.meet(a(), { petId: id, otherPetId: other }), { message: 'both homes must allow meetings, and be friends' });
  });
});

describe('what leaving takes with you', () => {
  it('removes only the leaver’s words and visits from a shared character', () => {
    share();
    change((p) => {
      p.heard = [{ at: NOON, by: ann, text: 'stays' }, { at: NOON, by: bo, text: 'goes' }];
    });
    erase(b(), { confirm: 'bo' });
    assert.deepEqual(saved().heard?.map((h) => h.text), ['stays']);
    assert.deepEqual(saved().guardians.map((g) => g.userId), [ann]);
  });
  it('copies the stored settings themselves', () => {
    social.setPrefs(a(), { leaderboard: true });
    assert.deepEqual(exportData(a()).stored.prefs, [{ key: 'privacy', value: { leaderboard: true } }]);
  });
  it('empties what the account stored', () => {
    social.setPrefs(a(), { leaderboard: false });
    server.accountDeleteId = () => undefined;
    erase(a(), { confirm: 'ann' });
    assert.deepEqual(server.storageList(ann, 'prefs').objects, []);
  });
  it('is held by a suspension until it ends', () => {
    server.storageWrite([record('sanctions', ann, { until: NOON + 1, reason: '', banned: false })]);
    assert.throws(() => erase(a(), { confirm: 'ann' }), { message: 'your account is under moderation and cannot be deleted yet' });
    assert.deepEqual(erase(at(NOON + 1), { confirm: 'ann' }), {});
  });
});

const answering = (prompt_tokens: number, completion_tokens: number, content = 'ok') =>
  ({ code: 200, body: JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens, completion_tokens } }) });
const talk = (message: string, call: Call = a()) => ai.talk(call, { petId: id, message });
const usePlatform = () => Object.assign(server.env, { AI_URL: 'http://m/v1', AI_MODEL: 'm' });
const sent = () => JSON.parse(server.asked.at(-1)?.body ?? '{}') as { max_tokens: number; messages: { role: string; content: string }[] };

describe('limits on talking', () => {
  beforeEach(usePlatform);
  it('stops exactly at the allowance, and 0 means none', () => {
    server.env.AI_DAILY_TOKENS = '10';
    server.answer = answering(6, 4);
    talk('one');
    assert.throws(() => talk('two'), { message: 'today’s free AI allowance is used up' });
    server.env.AI_DAILY_TOKENS = '0';
    assert.equal(talk('three').reply, 'ok');
  });
  it('takes a message of the longest length and no longer', () => {
    assert.equal(talk('x'.repeat(game.ai.maxMessage)).source, 'platform');
    assert.throws(() => talk('x'.repeat(game.ai.maxMessage + 1)), { message: `say something, up to ${game.ai.maxMessage} characters` });
  });
  it('tells the model only the needs that are low', () => {
    change((p) => { p.needs = { food: 29, energy: 30, joy: 90 }; });
    talk('hi');
    const system = sent().messages[0]?.content ?? '';
    assert.ok(system.includes('You are low on food.'));
    assert.ok(system.includes('Your temperament: trust '));
  });
  it('asks again on another day', () => {
    talk('hi');
    assert.equal(talk('hi', at(NOON + game.DAY)).cached, false);
  });
});

describe('what linking accepts', () => {
  const details = { provider: 'openai', model: 'm', key: 'k'.repeat(8), inputPerM: 0, outputPerM: 10000, dailyUsd: 0 };
  beforeEach(() => { server.env.AI_KEY_SECRET = 's'.repeat(32); });
  it('takes keys and prices at the edges, and refuses past them', () => {
    assert.deepEqual(ai.link(a(), details), {});
    assert.deepEqual(ai.link(a(), { ...details, key: 'k'.repeat(300) }), {});
    for (const key of ['k'.repeat(7), 'k'.repeat(301), 12_345_678 as unknown as string])
      assert.throws(() => ai.link(a(), { ...details, key }), { message: 'paste the provider’s API key' });
    for (const outputPerM of [10001, Number.NaN, '5' as unknown as number])
      assert.throws(() => ai.link(a(), { ...details, outputPerM }), { message: 'the output price must be a number from 0' });
    assert.throws(() => ai.link(a(), { ...details, model: 7 as unknown as string }), { message: 'a model name is required' });
  });
  it('needs a server secret of at least 32 characters', () => {
    server.env.AI_KEY_SECRET = 's'.repeat(31);
    assert.equal(secretKey(a()), undefined);
    assert.equal(ai.overview(a()).canLink, false);
    server.env.AI_KEY_SECRET = 's'.repeat(40);
    assert.equal(secretKey(a()), 's'.repeat(32));
  });
  it('has no limit on your own key when you set none, and stops exactly at one you set', () => {
    ai.link(a(), { ...details, inputPerM: 1_000, outputPerM: 1_000 });
    server.answer = answering(500, 500);
    talk('one');
    assert.equal(talk('two').source, 'own');
    ai.link(a(), { ...details, inputPerM: 1_000, outputPerM: 1_000, dailyUsd: 2 });
    assert.throws(() => talk('three'), { message: 'your daily AI limit is reached' });
  });
});

describe('the request to a provider', () => {
  const to: Provider = { source: 'own', url: 'https://x/v1', model: 'm', key: '', inputPerM: 0, outputPerM: 0, dailyUsd: 0 };
  it('carries the two messages and the reply limit, and a key only when there is one', () => {
    complete(a(), to, 'be kind', 'hello');
    assert.deepEqual(sent(), { model: 'm', max_tokens: game.ai.maxReplyTokens, messages: [{ role: 'system', content: 'be kind' }, { role: 'user', content: 'hello' }] });
    assert.deepEqual(server.asked[0]?.headers, { 'Content-Type': 'application/json' });
  });
  it('trims and shortens the reply, and estimates tokens when none are reported', () => {
    server.answer = { code: 200, body: JSON.stringify({ choices: [{ message: { content: ` ${'y'.repeat(600)} ` } }] }) };
    assert.deepEqual(complete(a(), to, 'abcd', 'efgh'), { text: 'y'.repeat(500), inputTokens: 2, outputTokens: 125 });
  });
  it('waits as long as it was told', () => {
    const waits: number[] = [];
    server.httpRequest = ((...args: unknown[]) => { waits.push(args[4] as number); return server.answer; });
    complete(a(), to, 's', 'm');
    server.env.AI_TIMEOUT_MS = '1234';
    complete(a(), to, 's', 'm');
    assert.deepEqual(waits, [game.ai.timeoutMs, 1234]);
  });
});
