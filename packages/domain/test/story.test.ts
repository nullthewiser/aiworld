import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const pet = () => game.createPet('a', 'Zelda', 'u', 0);

describe('diary', () => {
  it('keeps what happened, and hands it on as a CloudEvent', () => {
    const p = pet();
    for (let i = 0; i < 60; i++) game.record(p, 'went', i, 'pond');
    assert.equal(p.diary?.length, 50);
    const event = game.cloudEvent(p, game.must(p.diary[0]));
    assert.deepEqual([event.specversion, event.type, event.time, event.data.about], ['1.0', 'world.aiworld.went', '1970-01-01T00:00:00.010Z', 'pond']);
  });
});

describe('scene', () => {
  it('describes the moment from the game, never from what a player typed', () => {
    const p = pet();
    assert.match(game.scene(p, 0), /small friendly town/);
    p.at = 'pond';
    p.doing = 'play';
    p.companions = [{ kind: 'otter', since: 0 }];
    const words = game.scene(p, 0);
    assert.match(words, /winter in a quiet pond.*playing, with an otter/);
    assert.doesNotMatch(words, /Zelda/);
  });
});
