// A backup brings the whole game back, and a bad file changes nothing.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backups, type Backup } from '../src/backup.ts';
import { createGame } from '../src/game.ts';
import { memories } from '../src/memories.ts';
import { LocalNakama } from '../src/nk.ts';
import { startLocal } from '../src/start.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'backup-'));
const memory = { at: 1, text: 'I met a crow.', importance: 2 };
const backupAt = (data: string) => JSON.parse(readFileSync(join(data, 'before-restore.json'), 'utf8')) as Backup;

function computer(name?: string) {
  const data = folder();
  const nk = new LocalNakama(() => ({ code: 503, body: '' }));
  const game = createGame(nk, {});
  const kept = memories(data);
  if (name) {
    const { id } = JSON.parse(game.call('pet_create', { name })) as { id: string };
    kept.of(id).save([memory]);
  }
  let saves = 0;
  const copies = backups(data, nk, kept, () => { saves++; });
  const names = () => (JSON.parse(game.call('me', {})) as { pets: { name: string }[] }).pets.map((p) => p.name);
  return { data, copies, names, kept, saves: () => saves };
}
const carried = (backup: Backup) => JSON.parse(JSON.stringify(backup)) as Backup;

describe('a backup', () => {
  it('moves the character and its memories to another computer, keeping what was there', () => {
    const old = computer('Willow');
    const backup = carried(old.copies.take());
    const next = computer('Bramble');
    next.copies.put(backup);
    assert.deepEqual(next.names(), ['Willow']);
    assert.deepEqual(next.kept.of(String(Object.keys(backup.memories)[0])).load(), [memory]);
    assert.equal(next.saves(), 1);
    assert.equal(readdirSync(next.data).filter((f) => f.startsWith('memory-')).length, 1);
    // What was replaced can be restored the same way.
    const before = JSON.parse(JSON.stringify(backupAt(next.data))) as Backup;
    next.copies.put(before);
    assert.deepEqual(next.names(), ['Bramble']);
  });
  it('is refused, changing nothing, when it is not one of ours or is too new', () => {
    const here = computer('Willow');
    const good = carried(here.copies.take());
    const notOurs = { message: 'that file is not an AIWorld backup' };
    for (const bad of [null, { ...good, format: 'other' }, { ...good, memories: { '../ai': [] } }, { ...good, game: { ...good.game, wallets: 'x' } },
      { ...good, game: { ...good.game, objects: [['pets//x', { value: {}, version: '1' }], ...good.game.objects.map(([key, o]) => [key, { ...o, value: { pets: 5 } }])] } }])
      assert.throws(() => { here.copies.put(bad); }, notOurs);
    assert.throws(() => { here.copies.put({ ...good, version: 2 }); }, { message: 'that backup was made by a newer version of the app' });
    assert.deepEqual(here.names(), ['Willow']);
    assert.equal(here.saves(), 0);
    assert.deepEqual(readdirSync(here.data).filter((f) => f.endsWith('.json') && !f.startsWith('memory-')), []);
  });
  it('is offered to the window only, and accepted back through it', async () => {
    const running = await startLocal({ data: folder(), web: folder(), env: { AIWORLD_AI_MODEL: 'm' }, port: 0,
      fetch: () => Promise.reject(new Error('no server')) });
    const headers = { cookie: `aiworld_local=${running.token}`, 'X-CSRF': '1', 'Content-Type': 'application/json' };
    const post = (path: string, body: string) => fetch(running.url + path, { method: 'POST', headers, body });
    await post('bff/rpc/pet_create', '{"name":"Willow"}');
    const taken = await (await fetch(running.url + 'bff/backup', { headers })).text();
    assert.equal((await post('bff/restore', taken)).status, 204);
    const refused = await post('bff/restore', '{}');
    assert.deepEqual([refused.status, ((await refused.json()) as { message: string }).message], [400, 'that file is not an AIWorld backup']);
    assert.equal((await fetch(running.url + 'bff/backup')).status, 401);
    await running.stop();
  });
});
