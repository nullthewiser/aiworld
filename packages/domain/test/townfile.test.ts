import assert from 'node:assert/strict';
import town from '../../../levels/town.json' with { type: 'json' };
import * as game from '../src/index.ts';

const copy = () => structuredClone(town) as unknown as { places: Record<string, unknown>[]; scenery: Record<string, unknown>[] };

describe('town files', () => {
  it('accepts the town the game ships with', () => {
    assert.equal(game.townFile(town).places.length, 4);
  });
  it('refuses models from elsewhere, missing places and places off the map', () => {
    const far = copy(), foreign = copy(), short = copy();
    game.must(far.places[0]).x = 900;
    game.must(foreign.scenery[0]).model = 'https://example.com/x.glb';
    short.places.pop();
    assert.throws(() => game.townFile(far), /out of range/);
    assert.throws(() => game.townFile(foreign), /does not have/);
    assert.throws(() => game.townFile(short), /needs these places/);
    assert.throws(() => game.townFile('nonsense'), /not a town file/);
  });
  it('drops anything it does not know', () => {
    const extra = copy();
    game.must(extra.places[0]).script = 'alert(1)';
    assert.ok(!('script' in game.must(game.townFile(extra).places[0])));
  });
});
