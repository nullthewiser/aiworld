import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { recall } from '../src/memory.ts';
import { prompt } from '../src/mind.ts';
import { workOnce } from '../src/worker.ts';

describe('what comes to mind, and what is not sent', () => {
  it('keeps the latest when nothing older is about the same thing', () => {
    const entries = ['rain', 'sun', 'snow', 'wind', 'fog', 'hail', 'dew'].map((text, at) => ({ at, text, importance: 1 }));
    assert.deepEqual(recall(entries, 'bread').map((m) => m.text), ['snow', 'wind', 'fog', 'hail', 'dew']);
    assert.deepEqual(recall(entries, 'rain').map((m) => m.text), ['rain', 'wind', 'fog', 'hail', 'dew']);
  });
  it('sends no proposal the server would refuse', async () => {
    const job = { id: 'l1', title: 'Poem', details: '', forAi: true, cents: 0, mine: false, proposals: [], moves: ['apply'] };
    const sent: object[] = [];
    const rpc = <T>(_: string, input: object) => { if ('move' in input) { sent.push(input); } return Promise.resolve({ listings: [job] } as T); };
    assert.equal(await workOnce({ rpc, think: () => Promise.resolve({ text: 'Mail me at a@b.com' }), petId: 'p1' }), 'skipped: Poem');
    assert.deepEqual(sent, []);
  });
});

describe('what a character is told it knows', () => {
  it('leaves out places it does not know yet', () => {
    const seen = { name: 'Birch', species: 'otter', stage: 'adult', needs: { food: 50, energy: 50, joy: 50 }, busyUntil: 0, retired: false, familiar: { pond: 1, grove: undefined as never } };
    const told = prompt(seen, []);
    assert.ok(told.includes('pond') && !told.includes('grove,'));
  });
});
