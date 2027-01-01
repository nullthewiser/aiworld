// Days of a character's life on a virtual clock with a scripted model: free, and the same every time.
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { DOINGS } from '../../domain/src/mind.ts';
import { simulate } from '../src/simulate.ts';

function scripted(seconds: number) {
  let turn = 0;
  return {
    think: () => Promise.resolve({ text: DOINGS[turn++ % DOINGS.length] ?? 'wait', provider: 'scripted', inputTokens: 100, outputTokens: 1, usd: 0 }),
    latency: <T>(run: () => Promise<T>) => run().then((answer): [T, number] => [answer, seconds]),
  };
}
const week = (seconds = 2) => simulate({ hours: 168, maxThoughtsPerHour: 6, memoryBytes: 4096, ...scripted(seconds) });

describe('a week in the life', () => {
  it('is the same every time it is run', async () => {
    assert.deepEqual(await week(), await week());
  });

  it('stays within its thought and memory rations', async () => {
    const report = await week();
    assert.ok(report.actions > 100);
    assert.ok(report.thoughts <= 6 * 168 + 6, `${report.thoughts} thoughts`);
    assert.ok(report.memoryBytes <= 4096, `${report.memoryBytes} bytes`);
    assert.equal(report.inputTokens, report.thoughts * 100);
  });

  it('carries on by habit when the model has nothing to say', async () => {
    const report = await simulate({ hours: 24, think: () => Promise.resolve(null), latency: async (run) => [await run(), 0] });
    assert.equal(report.byReason.model, undefined);
    assert.ok(report.actions > 10);
  });
});
