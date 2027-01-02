import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { add, blankPicture, collection, keyMay, look, pictureIn, readPicture } from '../src/index.ts';

const art = 'k' + blankPicture().slice(1);
const rows = (cells: string) => Array.from({ length: 10 }, (_, i) => cells.slice(i * 10, i * 10 + 10)).join('\n');

describe('pictures', () => {
  it('reads a picture written as rows', () => {
    assert.equal(readPicture(rows(art)), art);
  });

  it('refuses what is not a whole picture in the known colours', () => {
    for (const bad of [undefined, 7, art.slice(1), art + 'k', 'z' + art.slice(1)]) assert.throws(() => readPicture(bad), { message: 'that is not a picture' }, String(bad));
    assert.throws(() => readPicture(blankPicture()), { message: 'draw something first' });
  });

  it('finds the rows in a longer answer', () => {
    assert.equal(pictureIn(`Here you are:\n\n${rows(art)}\nDone.`), art);
    assert.equal(pictureIn(art.slice(0, 50)), undefined);
    assert.equal(pictureIn(rows(blankPicture())), undefined);
  });

  it('is kept like any entry, private until shared', () => {
    const actor = { id: 'a', name: 'Ana', staff: false };
    const [kept] = add([], collection('pictures'), actor, { name: 'Pond', art: rows(art), share: 'private' }, { id: '1', now: 0 });
    assert.deepEqual(kept?.fields, { name: 'Pond', art, share: 'private', with: '' });
  });

  it('can be shown to one named player, and to nobody else', () => {
    const [mine, friend, stranger] = [{ id: 'a', name: 'Ana', staff: false }, { id: 'b', name: 'Bo', staff: false }, { id: 'c', name: 'Cy', staff: false }];
    const rule = collection('pictures');
    const give = (fields: object) => add([], rule, mine, { name: 'Pond', art, ...fields }, { id: '1', now: 0 });
    assert.throws(() => give({ share: 'one' }), { message: 'Their player name (for one person) is needed' });
    const entries = give({ share: 'one', with: 'Bo' });
    assert.deepEqual([mine, friend, stranger].map((who) => look(entries, rule, who).length), [1, 1, 0]);
  });

  it('lets a key add a picture only with the draw permission, and nothing else', () => {
    assert.equal(keyMay(['draw'], 'commons_do', 'pictures.add'), true);
    assert.equal(keyMay(['look', 'jobs'], 'commons_do', 'pictures.add'), false);
    assert.equal(keyMay(['draw'], 'commons_do', 'pictures.remove'), false);
    assert.equal(keyMay(['draw'], 'commons_do', 'journal.add'), false);
  });
});
