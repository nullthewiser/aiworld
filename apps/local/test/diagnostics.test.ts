// Help for a player whose game misbehaves, without giving anything private away.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { diagnostics } from '../src/diagnostics.ts';
import { problems } from '../src/problems.ts';
import { startLocal } from '../src/start.ts';

const status = { provider: 'ollama', url: 'http://127.0.0.1:11434/v1', fields: {}, model: 'llama', dailyRequests: 1, models: [], running: true, hasKey: false, keyKept: false };

describe('recent problems', () => {
  it('are kept once each in a row, the newest twenty, without secrets', () => {
    const written: string[] = [];
    const trouble = problems((line) => written.push(line), () => new Date(0));
    trouble.note('refused key sk-abcdefghijklmnopqrstuvwxyz123456\nagain');
    trouble.note('refused key sk-abcdefghijklmnopqrstuvwxyz123456\nagain');
    assert.equal(written.length, 1);
    assert.doesNotMatch(String(written[0]), /sk-abc|\n/);
    assert.match(String(trouble.recent()[0]), /^1970-01-01T00:00:00\.000Z refused key /);
    for (let n = 0; n < 25; n++) trouble.note(`problem ${n}`);
    assert.equal(trouble.recent().length, 20);
    assert.match(String(trouble.recent().at(-1)), /problem 24$/);
  });
});

describe('diagnostics', () => {
  it('say what is running, and leave out where it is', () => {
    const text = diagnostics({ version: '1.2.3', logFile: '/logs/main.log', ai: status, problems: ['x happened'] });
    for (const part of ['AIWorld 1.2.3', 'AI: ollama, model llama, on this computer, answering', 'Log file: /logs/main.log', 'x happened']) assert.ok(text.includes(part), part);
    assert.doesNotMatch(text, /11434/);
    const other = diagnostics({ version: '1', logFile: '', ai: { ...status, url: 'https://my-resource.example.com', model: '', running: false }, problems: [] });
    assert.ok(other.includes('AI: ollama, model none, elsewhere, not answering\nLog file: none\nPerformance file: none\nRecent problems:\nnone'));
    assert.doesNotMatch(other, /my-resource/);
  });
  it('record a reply that failed, and are offered to the window only', async () => {
    const folder = () => mkdtempSync(join(tmpdir(), 'diagnostics-'));
    const lines: string[] = [];
    const running = await startLocal({ data: folder(), web: folder(), env: { AIWORLD_AI_URL: 'http://127.0.0.1:1/v1', AIWORLD_AI_MODEL: 'm' }, port: 0,
      version: '9.9.9', log: (line) => lines.push(line), send: () => ({ code: 503, body: '' }),
      fetch: () => Promise.reject(new Error('no server')) });
    const headers = { cookie: `aiworld_local=${running.token}`, 'X-CSRF': '1', 'Content-Type': 'application/json' };
    const post = (name: string, input: object) => fetch(running.url + 'bff/rpc/' + name, { method: 'POST', headers, body: JSON.stringify(input) });
    const pet = (await (await post('pet_create', { name: 'Willow' })).json()) as { id: string };
    assert.equal((await post('pet_talk', { petId: pet.id, message: 'a private word' })).status, 400);
    const { text } = (await (await fetch(running.url + 'bff/diagnostics', { headers })).json()) as { text: string };
    assert.ok(text.includes('AIWorld 9.9.9'));
    assert.match(text, /talking failed: the AI model is not answering/);
    assert.doesNotMatch(text, /private word|Willow/);
    assert.ok(lines.some((line) => line.startsWith('talking failed')));
    assert.equal((await fetch(running.url + 'bff/diagnostics')).status, 401);
    await running.stop();
  });
});
