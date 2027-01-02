import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { tune } from '../src/tune.ts';

function fake() {
  const played: { frequency: number; from: number; to: number }[] = [];
  const last: { onended?: () => void } = {};
  let closed = 0;
  const context = {
    state: 'running', currentTime: 10, destination: {},
    createGain: () => ({ gain: { value: 1 }, connect: () => undefined }),
    createOscillator: () => {
      const note = { frequency: { value: 0 }, from: 0, to: 0, onended: undefined as (() => void) | undefined, connect: () => undefined,
        start(at: number) { this.from = at; },
        stop(at: number) { played.push({ frequency: this.frequency.value, from: this.from, to: at }); last.onended = () => this.onended?.(); } };
      return note;
    },
    close() { closed += 1; this.state = 'closed'; return Promise.resolve(); },
  };
  return { make: () => context as unknown as AudioContext, played, last, closes: () => closed };
}

describe('a little tune', () => {
  it('plays one note after another and closes when the last ends, once', () => {
    const f = fake();
    const stop = tune([440, 880], f.make, 0.5);
    assert.deepEqual(f.played, [{ frequency: 440, from: 10, to: 10.5 }, { frequency: 880, from: 10.5, to: 11 }]);
    f.last.onended?.();
    stop();
    assert.equal(f.closes(), 1);
  });

  it('is simply silent where there is no sound', () => {
    assert.doesNotThrow(() => { tune([440], () => { throw new Error('no audio'); })(); });
    // With nothing passed in, this runs where there is no audio at all.
    assert.doesNotThrow(() => { tune([440])(); });
  });
});
