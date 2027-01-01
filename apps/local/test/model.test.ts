import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fakeLlm } from '../../../scripts/fake-llm.mjs';
import { address } from '../src/address.ts';
import { installed, preferred } from '../src/ai.ts';
import { googleToken } from '../src/google.ts';
import { modelChoice, type Settings } from '../src/model.ts';
import { noVault, portVault, type Port, type Vault } from '../src/vault.ts';

const file = () => join(mkdtempSync(join(tmpdir(), 'aiworld-ai-')), 'ai.json');
const names = (ids: string[]) => (() => Promise.resolve(Response.json({ data: ids.map((id) => ({ id })) }))) as unknown as typeof fetch;
const down = (() => Promise.reject(new Error('refused'))) as unknown as typeof fetch;
const vault: Vault = { seal: (text) => Promise.resolve(`sealed:${text}`), open: (sealed) => Promise.resolve(sealed.slice(7)) };
const settings = (extra: Partial<Settings> = {}): Settings => ({ file: file(), env: {}, game: {}, fetch: names(['a']), vault, google: () => Promise.resolve('token'), ...extra });

describe('provider addresses', () => {
  it('keeps cloud addresses fixed and fills platform parts with plain names only', () => {
    assert.equal(address('openai', {}, 'https://elsewhere.example'), 'https://api.openai.com/v1');
    assert.equal(address('bedrock', { region: 'us-east-1' }), 'https://bedrock-runtime.us-east-1.amazonaws.com/openai/v1');
    assert.throws(() => address('foundry', { resource: 'evil.example/' }), /resource/);
    assert.throws(() => address('vertex'), /project/);
    assert.throws(() => address('nobody'), /listed/);
  });
  it('lets your own servers move, encrypted unless they are close by', () => {
    assert.equal(address('ollama'), 'http://127.0.0.1:11434/v1');
    for (const ok of ['http://localhost:9/v1/', 'http://192.168.1.5/v1', 'http://[::1]:9/v1', 'https://ai.example/v1']) assert.ok(address('custom', {}, ok));
    for (const bad of ['http://ai.example/v1', 'ftp://127.0.0.1', 'nonsense', '']) assert.throws(() => address('custom', {}, bad), /https/);
  });
});

describe('asking what a provider has', () => {
  it('sends the key, and copes with no list or no answer', async () => {
    let seen: unknown;
    const spy = ((_url: string, init: RequestInit) => { seen = init.headers; return Promise.resolve(Response.json({})); }) as unknown as typeof fetch;
    assert.deepEqual(await installed('http://x', 'k', spy), []);
    assert.deepEqual(seen, { Authorization: 'Bearer k' });
    assert.equal(await installed('http://x', '', down), undefined);
    assert.equal(preferred(['q', 'llama3.2:1b']), 'llama3.2:1b');
    assert.equal(preferred(['q']), 'q');
    assert.equal(preferred([]), 'llama3.2');
  });
});

describe('choosing a provider', () => {
  it('starts with Ollama, or the address given, and still starts when nothing listens', async () => {
    const game: Record<string, string> = {};
    await modelChoice(settings({ game }));
    assert.equal(game.AI_URL, 'http://127.0.0.1:11434/v1');
    assert.equal(game.AI_DAILY_TOKENS, '0');
    await modelChoice(settings({ game, fetch: down }));
    assert.equal(game.AI_MODEL, 'llama3.2');
    const given = await modelChoice(settings({ env: { AIWORLD_AI_URL: 'http://127.0.0.1:1/v1', AIWORLD_AI_MODEL: 'm', AIWORLD_AI_KEY: 'k' }, fetch: down }));
    assert.deepEqual(await given.status(), { provider: 'custom', url: 'http://127.0.0.1:1/v1', fields: {}, model: 'm', dailyRequests: 200, models: [], running: false, hasKey: true, keyKept: false });
  });
  it('keeps a key sealed, for the address it was typed for and no other', async () => {
    const where = file();
    const game: Record<string, string> = {};
    const first = await modelChoice(settings({ file: where, game }));
    await first.choose({ provider: 'openai', model: ' gpt ', key: ' secret ' });
    assert.equal(game.AI_API_KEY, 'secret');
    assert.equal(game.AI_TOKEN_FIELD, 'max_completion_tokens');
    assert.equal(game.AI_DAILY_TOKENS, '50000');
    assert.ok(!readFileSync(where, 'utf8').includes('"secret"'));
    const later = await modelChoice(settings({ file: where, game }));
    await later.choose({ provider: 'openai', model: 'other' });
    assert.equal((await later.status()).keyKept, true);
    await later.choose({ provider: 'mistral', model: 'm' });
    assert.equal(game.AI_API_KEY, '');
    assert.equal((await later.status()).hasKey, false);
  });
  it('reads a file from before providers, and forgets a key it cannot store', async () => {
    const where = file();
    writeFileSync(where, JSON.stringify({ model: 'old' }));
    const model = await modelChoice(settings({ file: where, vault: noVault }));
    assert.equal((await model.status()).model, 'old');
    await model.choose({ provider: 'openai', model: 'm', key: 'k' });
    assert.deepEqual([(await model.status()).hasKey, (await model.status()).keyKept], [true, false]);
    assert.equal((await (await modelChoice(settings({ file: where, vault: noVault }))).status()).hasKey, false);
  });
  it('refuses what is missing, and agents you have not accepted', async () => {
    const model = await modelChoice(settings());
    await assert.rejects(model.choose({}), /listed/);
    await assert.rejects(model.choose({ provider: 'ollama' }), /model name/);
    await assert.rejects(model.choose({ provider: 'ollama', model: 'x'.repeat(201) }), /model name/);
    await assert.rejects(model.choose({ provider: 'ollama', model: 'm', dailyRequests: -1 }), /daily limit/);
    await assert.rejects(model.choose({ provider: 'hermes', model: 'm' }), /agents/);
    await model.choose({ provider: 'hermes', model: 'hermes-agent', acceptAgent: true });
  });
});

describe('using the chosen provider', () => {
  it('answers a test, counts paid requests and says why when it cannot', async () => {
    const fake = fakeLlm({ reply: 'hello' });
    const url = await fake.listen();
    const model = await modelChoice(settings({ env: { AIWORLD_AI_URL: url, AIWORLD_AI_MODEL: 'm' } }));
    assert.deepEqual(await model.test(), { ok: true, reply: 'hello' });
    await model.choose({ provider: 'openclaw', model: 'openclaw/default', url, acceptAgent: true, dailyRequests: 1 });
    assert.equal((await model.test()).ok, true);
    assert.deepEqual(await model.test(), { ok: false, reply: 'daily call limit reached' });
    fake.server.close();
  });
  it('fetches a fresh Google token for Vertex, and carries on without one', async () => {
    const game: Record<string, string> = {};
    let signedIn = true;
    const model = await modelChoice(settings({ game, google: () => (signedIn ? Promise.resolve('fresh') : Promise.reject(new Error('no'))) }));
    await model.choose({ provider: 'vertex', model: 'google/g', fields: { project: 'p', location: 'global' } });
    await model.ready();
    assert.equal(game.AI_API_KEY, 'fresh');
    signedIn = false;
    await model.ready();
    assert.equal(game.AI_API_KEY, '');
  });
  it('says so when there is no Google sign-in on this computer', async () => {
    const before = { ...process.env };
    Object.assign(process.env, { HOME: mkdtempSync(join(tmpdir(), 'nobody-')), METADATA_SERVER_DETECTION: 'none', GOOGLE_APPLICATION_CREDENTIALS: '' });
    await assert.rejects(googleToken(), Error);
    process.env = before;
  });
});

describe('asking the app to seal a key', () => {
  it('matches each answer to its question', async () => {
    let answer: (event: { data: { id: number; text?: string } }) => void = () => undefined;
    const port: Port = {
      on: (_event, listener) => { answer = listener; },
      postMessage: (message) => { const { id, vault: what, text } = message as { id: number; vault: string; text: string }; queueMicrotask(() => { answer({ data: { id, text: `${what}:${text}` } }); }); },
    };
    const through = portVault(port);
    assert.deepEqual(await Promise.all([through.seal('a'), through.open('b')]), ['seal:a', 'open:b']);
    answer({ data: { id: 99 } });
    assert.equal(await noVault.open('x'), undefined);
  });
});
