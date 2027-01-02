import './dom.ts';
import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'mocha';

const realFetch = globalThis.fetch;
let answers: Record<string, () => Response> = {};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const { Refused, SignInNeeded } = await import('../src/api.ts');
const { store, act, refresh, explain } = await import('../src/store.ts');
const { messages } = await import('../src/messages.ts');

describe('shared screen state', () => {
  before(() => {
    globalThis.fetch = ((url: string) => {
      const answer = answers[url];
      return answer ? Promise.resolve(answer()) : Promise.reject(new Error('offline'));
    }) as typeof fetch;
  });
  after(() => { globalThis.fetch = realFetch; });
  beforeEach(() => {
    answers = { 'bff/user': () => json({}), 'bff/rpc/me': () => json({ username: 'ann' }), 'bff/rpc/friend_add': () => json({}) };
    Object.assign(store, { me: undefined, status: '', signedOut: true, offline: true });
  });

  it('loads who you are', async () => {
    await refresh();
    assert.equal((store.me as { username: string } | undefined)?.username, 'ann');
    assert.deepEqual([store.signedOut, store.offline], [false, false]);
  });
  it('does one thing, reloads and says so', async () => {
    assert.deepEqual(await act('friend_add', { username: 'bo' }, 'done'), {});
    assert.equal(store.status, 'done');
  });
  it('explains refusals, signing out and being offline', async () => {
    answers['bff/rpc/friend_add'] = () => json({ message: 'no such user' }, 400);
    assert.equal(await act('friend_add', { username: 'zz' }), undefined);
    assert.equal(store.status, 'no such user');
    answers = { 'bff/user': () => json({}) };
    store.offline = false;
    await refresh();
    assert.equal(store.offline, true);
    store.signedOut = false;
    explain(new SignInNeeded());
    assert.equal(store.signedOut, true);
    explain(new Refused('no'));
    assert.equal(store.status, 'no');
  });
});

describe('translations', () => {
  const keys = (value: object, prefix = ''): string[] => Object.entries(value)
    .flatMap(([k, v]) => (typeof v === 'object' ? keys(v as object, prefix + k + '.') : [prefix + k])).sort((a, b) => a.localeCompare(b));
  it('French and Spanish have every English line, and nothing else', () => {
    assert.deepEqual(keys(messages.fr), keys(messages.en));
    assert.deepEqual(keys(messages.es), keys(messages.en));
  });
});
