import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'mocha';
import square from '../public/towns/square.json' with { type: 'json' };
import { chosenTown, readyTowns, sharedTown, showTown, visitTown } from '../src/towns.ts';
import { webgl } from '../src/town.ts';

describe('the town shown on this device', () => {
  const reload = location.reload.bind(location), fetched = globalThis.fetch;
  let reloads = 0;
  beforeEach(() => { localStorage.clear(); reloads = 0; location.reload = () => { reloads++; }; });
  afterEach(() => { location.reload = reload; globalThis.fetch = fetched; });

  it('is the standard one until a good town is chosen', () => {
    assert.equal(chosenTown(), undefined);
    const town = sharedTown(JSON.stringify(square));
    assert.ok(town);
    showTown(town);
    assert.deepEqual(chosenTown(), town);
    showTown(undefined);
    assert.deepEqual([chosenTown(), reloads], [undefined, 2]);
  });
  it('ignores what the game cannot draw', () => {
    assert.equal(sharedTown('{"places": 3}'), undefined);
    localStorage.setItem('aiworld.town', 'not a town');
    assert.equal(chosenTown(), undefined);
  });
  it('visits one shipped with the game', async () => {
    let asked = '';
    globalThis.fetch = ((url: string) => { asked = url; return Promise.resolve(new Response(JSON.stringify(square))); }) as typeof fetch;
    await visitTown('square');
    assert.deepEqual([asked, reloads, readyTowns.includes('square')], ['towns/square.json', 1, true]);
    assert.ok(chosenTown());
  });
});

describe('the picture', () => {
  class Fake { shadowMap = { enabled: false }; readonly options: { antialias: boolean }; constructor(options: { antialias: boolean }) { this.options = options; } }
  const made = (plain?: boolean) => webgl(plain, Fake as never) as unknown as Fake;
  it('drops smoothing and shadows when asked to be simple', () => {
    assert.deepEqual([made().options.antialias, made().shadowMap.enabled], [true, true]);
    assert.deepEqual([made(true).options.antialias, made(true).shadowMap.enabled], [false, false]);
  });
});
