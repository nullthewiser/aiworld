import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import * as game from '../src/index.ts';

const ann = { id: 'a', name: 'ann', staff: false };
const bo = { id: 'b', name: 'bo', staff: false };
const mod = { id: 'm', name: 'mod', staff: true };
const other = { id: 'n', name: 'nia', staff: true };
const stamp = { id: 'e1', now: 0 };

describe('what staff-checked work pays', () => {
  it('pays whoever took a job, once it is approved', () => {
    const jobs = game.collection('jobs');
    const list = game.add([], jobs, mod, { name: 'n', body: 'b', kind: 'art', pay: 7 }, stamp);
    const step = (actor: game.Actor, name: string) => { game.act(list, jobs, actor, { id: 'e1', name }); return game.payout(list, jobs, { id: 'e1', name }); };
    assert.deepEqual(step(ann, 'claim'), []);
    assert.deepEqual(step(ann, 'submit'), []);
    // Nobody settles their own entry, so a second member of staff approves.
    assert.deepEqual(step(other, 'approve'), [{ userId: 'a', coins: 7 }]);
    assert.throws(() => step(other, 'approve'), game.RuleError);
  });
  it('pays a contributor no more than the most allowed', () => {
    const rule = game.collection('contributions');
    const list = game.add([], rule, bo, { kind: 'art', body: 'x', amount: 500, show: 'no' }, stamp);
    assert.deepEqual(game.payout(list, rule, { id: 'e1', name: 'verify' }), [{ userId: 'b', coins: 50 }]);
    assert.deepEqual(game.payout(list, rule, { id: 'gone', name: 'verify' }), []);
  });
});
