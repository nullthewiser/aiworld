// Working offline is enforced, not only described: nothing leaves this computer while it is on.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { offlineStops, onThisComputer } from '../../../packages/domain/src/index.ts';
import { modelChoice } from '../src/model.ts';
import { noVault } from '../src/vault.ts';

const refusal = { message: 'that provider needs the internet: turn off Work offline first' };

async function choice(file: string, url: string) {
  const calls: string[] = [];
  const game: Record<string, string> = {};
  const fetch = (input: string | URL | Request) => {
    calls.push(input instanceof Request ? input.url : input.toString());
    return Promise.resolve(Response.json({ data: [{ id: 'm' }] }));
  };
  const model = await modelChoice({ file, env: { AIWORLD_AI_URL: url, AIWORLD_AI_MODEL: 'm' }, game, fetch, vault: noVault, google: () => Promise.resolve('') });
  return { model, calls, game };
}
const folder = () => join(mkdtempSync(join(tmpdir(), 'offline-')), 'ai.json');

describe('working offline', () => {
  it('counts only this computer as not needing a network', () => {
    const here = ['http://127.0.0.1:11434/v1', 'http://localhost/v1', 'http://[::1]:80'];
    const away = ['http://192.168.1.5:11434', 'https://api.example.com', 'http://localhost.example.com', 'http://127.0.0.1.example.com'];
    assert.deepEqual([...here, ...away].map(onThisComputer), [true, true, true, false, false, false, false]);
    assert.deepEqual(offlineStops, ['weather', 'map', 'cloudAi', 'onlineWorld', 'updates']);
  });

  it('asks nothing of a provider elsewhere, and remembers that after a restart', async () => {
    const file = folder();
    const first = await choice(file, 'https://api.example.com/v1');
    first.model.setOffline(true);
    const again = await choice(file, 'https://api.example.com/v1');
    assert.equal(again.game.AI_URL, '');
    assert.equal(await again.model.ask('hello'), null);
    assert.deepEqual(await again.model.test(), { ok: false, reply: refusal.message });
    assert.equal((await again.model.status()).running, false);
    assert.deepEqual(again.calls, []);
    again.model.setOffline(false);
    assert.equal(again.game.AI_URL, 'https://api.example.com/v1');
    assert.equal((await again.model.status()).running, true);
  });

  it('keeps a model on this computer working, and refuses a switch to one elsewhere', async () => {
    const { model, game } = await choice(folder(), 'http://127.0.0.1:11434/v1');
    model.setOffline(true);
    assert.equal(game.AI_URL, 'http://127.0.0.1:11434/v1');
    assert.equal((await model.status()).running, true);
    await assert.rejects(model.choose({ provider: 'custom', url: 'https://api.example.com/v1', model: 'm' }), refusal);
    assert.equal(game.AI_URL, 'http://127.0.0.1:11434/v1');
  });
});
