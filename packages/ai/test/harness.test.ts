import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { remoteHarness, type View } from '../src/harness.ts';
import { simulate } from '../src/simulate.ts';

const view = { may: ['eat'], remember: ['I chose to eat.'], spend: { thoughtsLeft: 3 } } as unknown as View;
const answering = (res: () => Response) => {
  const sent: { url: string; body: string }[] = [];
  const fetch = ((url: string, init: RequestInit) => { sent.push({ url, body: init.body as string }); return Promise.resolve(res()); }) as unknown as typeof globalThis.fetch;
  return { sent, harness: remoteHarness({ url: 'http://localhost:9000/choose', fetch }) };
};

describe('your own harness', () => {
  it('is sent the view, and its answer and token counts are kept', async () => {
    const { sent, harness } = answering(() => Response.json({ doing: 'eat', inputTokens: 12.4, outputTokens: 3 }));
    assert.deepEqual(await harness.choose(view, []), { text: 'eat', provider: 'harness', inputTokens: 12, outputTokens: 3, usd: 0 });
    assert.deepEqual(sent, [{ url: 'http://localhost:9000/choose', body: JSON.stringify(view) }]);
  });

  it('counts nothing it was not told, and never a negative', async () => {
    const { harness } = answering(() => Response.json({ doing: 'eat', inputTokens: -5, outputTokens: 'many' }));
    const answer = await harness.choose(view, []);
    assert.deepEqual([answer?.inputTokens, answer?.outputTokens], [0, 0]);
  });

  it('gives no answer when it refuses, breaks or is not there', async () => {
    const broken = [() => new Response('no', { status: 500 }), () => new Response('not json'), () => { throw new Error('refused'); }];
    for (const res of broken) assert.equal(await answering(res).harness.choose(view, []), null);
  });

  it('has to be a web address', () => {
    assert.throws(() => remoteHarness({ url: 'file:///bin/sh' }), { message: 'a harness address starts with http or https' });
  });
});

describe('measuring your own harness', () => {
  it('runs it over a virtual day, counting what it took', async () => {
    const answer = { text: 'explore', provider: 'harness', inputTokens: 2, outputTokens: 1, usd: 0 };
    const report = await simulate({ hours: 1, harness: { choose: () => Promise.resolve(answer) }, latency: async (run) => [await run(), 5] });
    assert.ok(report.thoughts > 0);
    assert.deepEqual([report.meanAnswerSeconds, report.inputTokens, report.byReason.model], [5, report.thoughts * 2, report.thoughts]);
  });
});
