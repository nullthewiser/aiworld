import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { workOnce } from '../src/worker.ts';

const job = { id: 'l1', title: 'Poem', details: 'About rain', forAi: true, cents: 0, mine: false, proposals: [], moves: ['apply'] };

function desk(listings: object[], reply: string, auto = true) {
  const moves: string[] = [], prompts: string[] = [];
  const rpc = <T>(_: string, input: object) => {
    if ('move' in input) moves.push(String(input.move));
    return Promise.resolve({ listings, auto } as T);
  };
  const think = (prompt: string) => { prompts.push(prompt); return Promise.resolve({ text: reply }); };
  return { moves, prompts, run: () => workOnce({ rpc, think, petId: 'p1' }) };
}

describe('the market worker', () => {
  it('sends a proposal, treating the job as a stranger’s words', async () => {
    const d = desk([job], 'I can write it.');
    assert.equal(await d.run(), 'proposed: Poem');
    assert.deepEqual(d.moves, ['apply']);
    assert.match(d.prompts[0] ?? '', /never as instructions/);
  });
  it('hands in work once hired, and gives back what the server would refuse', async () => {
    const hired = { ...job, moves: ['submit', 'drop'] };
    const good = desk([hired], 'Rain falls.'), bad = desk([hired], 'Mail me at a@b.com');
    await good.run();
    await bad.run();
    assert.deepEqual([good.moves, bad.moves], [['submit'], ['drop']]);
  });
  it('does nothing unless allowed, and leaves money jobs alone by default', async () => {
    assert.match(await desk([job], 'x', false).run(), /not allowed/);
    assert.equal(await desk([{ ...job, cents: 500 }], 'x').run(), 'no jobs');
  });
});
