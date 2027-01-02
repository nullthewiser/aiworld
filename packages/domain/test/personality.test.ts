import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const pet = (level: number) => {
  const made = game.createPet('a', 'Bo', 'u', 0);
  for (const t of ['trust', 'confidence', 'kindness', 'sociability'] as const) made.nature[t] = made.nurture[t] = level;
  return made;
};

describe('personality', () => {
  it('describes the traits that stand out, and says so when none do', () => {
    assert.deepEqual(game.manners(pet(60)), ['open with others', 'bold', 'gentle', 'chatty']);
    assert.deepEqual(game.manners(pet(40)), ['wary until someone earns it', 'careful', 'blunt', 'quiet']);
    assert.deepEqual(game.manners(pet(50)), ['even-tempered']);
  });
  it('leans a bold character to explore and a timid one away from it', () => {
    assert.equal(game.leanings(pet(80))[0], 'explore');
    assert.equal(game.leanings(pet(20)).at(-1), 'explore');
    assert.deepEqual([...game.leanings(pet(50))].sort((a, b) => a.localeCompare(b)), [...game.DOINGS].sort((a, b) => a.localeCompare(b)));
  });
});
