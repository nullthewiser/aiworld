import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import * as d from '../src/index.ts';

const none = { given: 0, received: 0 };

describe('free AI earned by helping', () => {
  it('adds to today, and taking it back never goes below nothing', () => {
    const earned = d.earnAi(none, 2000);
    assert.equal(earned.earned, 2000);
    assert.equal(d.aiLeft(100, 500, earned), 1600);
    assert.equal(d.earnAi(earned, -500).earned, 1500);
    assert.equal(d.earnAi(none, -500).earned, 0);
  });
});

describe('giving free AI to a friend', () => {
  it('moves what is left from one to the other', () => {
    assert.deepEqual(d.giveAi(100, 40, none, none, 60), { from: { given: 60, received: 0 }, to: { given: 0, received: 60 } });
    assert.equal(d.aiLeft(100, 40, { given: 60, received: 0 }), 0);
    assert.equal(d.aiLeft(100, 500, none), 0);
    assert.equal(d.aiLeft(100, 120, { given: 0, received: 50 }), 30);
  });
  it('refuses nonsense, more than is left, and more than a day’s worth for the friend', () => {
    for (const wrong of [0, -5, 1.5, '3', Number.NaN]) assert.throws(() => d.giveAi(100, 0, none, none, wrong), { message: 'give a whole number of tokens' }, String(wrong));
    assert.throws(() => d.giveAi(100, 90, none, none, 11), { message: 'you have 10 tokens left to give today' });
    assert.throws(() => d.giveAi(100, 0, none, { given: 0, received: 95 }, 6), { message: 'they can only be given 5 more today' });
    assert.throws(() => d.giveAi(100, 0, none, { given: 0, received: 200 }, 1), { message: 'they can only be given 0 more today' });
  });
});
