import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { capped, chooseModel, digest, runSuite, stale, uncovered, type EvalConfig } from '../src/evals.ts';
import type { Answer } from '../src/router.ts';

const free = { name: 'local', baseURL: 'http://127.0.0.1:1/v1', model: 'tiny', inputPerM: 0, outputPerM: 0 };
const paid = { name: 'cheap', baseURL: 'http://127.0.0.1:1/v1', model: 'small-1', inputPerM: 0.1, outputPerM: 0.5 };
const config: EvalConfig = { maxUsd: 0.1, maxCalls: 2, models: [free, paid] };
const says = (text: string) => (): Promise<Answer> => Promise.resolve({ text, provider: 'p', inputTokens: 1, outputTokens: 1, usd: 0 });
const silent = () => Promise.resolve(null);

describe('evals', () => {
  it('run free models freely and paid ones only when told to, from the pinned list', () => {
    assert.equal(chooseModel(config, 'local', {}), free);
    assert.equal(chooseModel(config, 'cheap', { AI_PAID: '1' }), paid);
    assert.throws(() => chooseModel(config, 'cheap', {}), /costs money/);
    assert.throws(() => chooseModel(config, 'huge', { AI_PAID: '1' }), /Pinned: local, cheap/);
    assert.equal(capped(config, paid).status()[0]?.model, 'small-1');
  });

  it('notice when a file, or the pinned model, has changed since the last pass', () => {
    assert.equal(digest(['a\r\nb']), digest(['a\nb']));
    assert.notEqual(digest(['a', 'b']), digest(['ab']));
    const lock = { same: { sha: '1', model: 'tiny', date: '' }, edited: { sha: '1', model: 'tiny', date: '' }, retired: { sha: '1', model: 'old', date: '' } };
    assert.deepEqual(stale({ same: '1', edited: '2', retired: '1', never: '1' }, lock, config), ['edited', 'retired', 'never']);
  });

  it('require cases for every skill', () => {
    assert.deepEqual(uncovered(['a', 'b', 'c'], [{ files: ['a'], cases: [{ task: 't', expect: [] }] }, { files: ['b'] }]), ['b', 'c']);
  });

  it('check answers, and stop when no more can be had', async () => {
    const suite = { files: [], cases: [{ task: 'first?', expect: ['Test'] }, { task: 'second?', expect: ['fix', 'log'] }] };
    assert.deepEqual(await runSuite(suite, 'skill', says('Write the TEST, fix it, log it')), []);
    assert.deepEqual(await runSuite(suite, 'skill', says('write a test')), ['second? (missing: fix, log)']);
    assert.deepEqual(await runSuite(suite, 'skill', silent), ['no answer (cap reached or model unreachable): first?']);
  });

  it('let the model live as a character and require usable choices', async () => {
    const suite = { files: [], live: { hours: 1, thoughtsPerHour: 3 } };
    assert.deepEqual(await runSuite(suite, '', says('explore')), []);
    assert.match((await runSuite(suite, '', says('dance'))).join(), /never chose|not one of the actions/);
    let turn = 0;
    assert.match((await runSuite(suite, '', () => says(turn++ ? 'dance' : 'explore')())).join(), /not one of the actions/);
    assert.deepEqual(await runSuite({ files: [] }, '', silent), []);
  });
});
