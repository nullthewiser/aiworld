import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { bodies } from '@creature/domain';
import { lookOf } from '../src/looks.ts';

describe('what a character wears', () => {
  it('is the chosen pack body, or the one for their kind, showing their mood', () => {
    const [kenney] = bodies;
    assert.equal(lookOf({ body: kenney?.model, species: 'robot' })?.model, 'packs/kenney-play/character.glb');
    assert.equal(lookOf({ species: 'robot' })?.idle, 'Idle');
    assert.equal(lookOf({ species: 'robot' }, 'happy')?.idle, 'Dance');
    assert.equal(lookOf({ species: 'fox' }), undefined);
    assert.equal(lookOf({}), undefined);
  });
});
