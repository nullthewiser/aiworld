import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import * as game from '../src/index.ts';
import town from '../../../levels/town.json' with { type: 'json' };

const good = { id: 'my-pack', title: 'Mine', author: 'Me', licence: 'CC0-1.0', models: ['a.glb'] };
const root = new URL('../../../apps/web/public/models/packs/', import.meta.url);

describe('contributed packs', () => {
  it('reads a good manifest', () => {
    assert.deepEqual(game.packManifest({ ...good, source: 'my own', extra: 1 }), { ...good, source: 'my own', textures: [] });
  });
  it('refuses unusable licences, ids and file names', () => {
    for (const bad of [null, { ...good, licence: 'CC-BY-NC-4.0' }, { ...good, id: 'No Way' }, { ...good, author: ' ' }, { ...good, models: ['../a.glb'] }, { ...good, textures: 'x' }]) {
      assert.throws(() => game.packManifest(bad), game.RuleError);
    }
  });
  it('lists every pack in the repository, each with its licence', () => {
    const installed = { models: [] as string[], textures: [] as string[], paths: [] as unknown[], characters: [] as unknown[] };
    for (const id of existsSync(root) ? readdirSync(root).sort((a, b) => a.localeCompare(b)) : []) {
      const pack = game.packManifest(JSON.parse(readFileSync(new URL(`${id}/pack.json`, root), 'utf8')));
      assert.equal(pack.id, id);
      assert.ok(existsSync(new URL(`${id}/LICENSE`, root)));
      installed.paths.push(...(pack.paths ?? []));
      installed.characters.push(...(pack.characters ?? []).map((c) => ({ ...c, model: `packs/${id}/${c.model}` })));
      for (const kind of ['models', 'textures'] as const) installed[kind].push(...pack[kind].map((f) => `packs/${id}/${f}`));
    }
    assert.deepEqual(game.packRules.installed, installed);
  });
});

describe('Tiled maps', () => {
  const standard = game.townFile(town);
  it('round-trips the standard town', () => {
    assert.deepEqual(game.fromTiled(JSON.parse(JSON.stringify(game.toTiled(standard)))), standard);
  });
  it('reads the older "class" name and refuses other files', () => {
    const map = game.toTiled(standard) as { layers: { objects: { type: string; class?: string }[] }[] };
    for (const o of map.layers[0]?.objects ?? []) { o.class = o.type; o.type = ''; }
    assert.deepEqual(game.fromTiled(map), standard);
    assert.throws(() => game.fromTiled({}), /not a Tiled map/);
  });
});

describe('ready-made towns', () => {
  it('are all good town files', () => {
    const towns = new URL('../../../apps/web/public/towns/', import.meta.url);
    for (const file of readdirSync(towns)) assert.ok(game.townFile(JSON.parse(readFileSync(new URL(file, towns), 'utf8'))).places.length);
  });
});

describe('paths a pack brings', () => {
  const base = { id: 'pp', title: 'P', author: 'me', licence: 'CC0-1.0' };
  const ability = { name: 'wave', title: ['Wave', 'Saluer', 'Saludar'], rank: 0, energy: 8, hours: 2, needs: { joy: 5 } };
  const path = { id: 'greeter', title: ['Greeter', 'Hôte', 'Anfitrión'], abilities: [ability] };
  const with_ = (change: object, over: object = {}) => ({ ...base, paths: [{ ...path, ...over, abilities: [{ ...ability, ...change }] }] });

  it('are rebuilt field by field', () => {
    assert.deepEqual(game.packManifest(with_({ coins: 99, others: { joy: 99 } })).paths, [path]);
  });
  it('are refused outside their limits', () => {
    const bad = [with_({ name: 'glow' }), with_({}, { id: 'bard' }), with_({ name: 'No' }), with_({ title: ['Wave'] }), with_({ energy: 1 }), with_({ hours: 99 }), with_({ rank: 1.5 }),
      with_({ needs: { coins: 5 } }), with_({ needs: { joy: 99 } }), { ...base, paths: [] }, { ...base, paths: 'x' }, { ...base, paths: [null] }];
    for (const input of bad) assert.throws(() => game.packManifest(input), game.RuleError);
  });
  it('can be taken and used like any other once installed', () => {
    assert.deepEqual([game.pathTitles.lamplighter?.[0], game.abilityTitles.kindle?.[0]], ['Lamplighter', 'Light a lamp']);
    const pet = game.createPet('p1', 'Bo', 'ann', 0);
    game.choosePath(pet, 'lamplighter', 0);
    pet.needs.joy = 50;
    game.useAbility(pet, 'kindle', 0);
    assert.equal(pet.needs.joy, 58);
  });
});
