import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { picture } from '../../domain/src/index.ts';
import { drawOnce } from '../src/draw.ts';

const art = 'b'.repeat(100);

function easel(reply: string | null) {
  const kept: object[] = [], prompts: string[] = [];
  const rpc = <T>(_: string, input: object) => { kept.push(input); return Promise.resolve({} as T); };
  const think = (prompt: string) => { prompts.push(prompt); return Promise.resolve(reply === null ? null : { text: reply }); };
  return { kept, prompts, rpc, think };
}
const rows = Array.from({ length: 10 }, () => 'b'.repeat(10)).join('\n');

describe('a character drawing', () => {
  it('keeps the picture, private, with what it is of', async () => {
    const e = easel(rows);
    assert.equal(await drawOnce({ rpc: e.rpc, think: e.think, name: 'Willow', of: 'the pond' }), 'drew: the pond');
    assert.deepEqual(e.kept, [{ collection: 'pictures', move: 'add', fields: { name: 'Willow: the pond', art, share: 'private' } }]);
    assert.ok(e.prompts[0]?.includes('10 squares wide') && e.prompts[0].includes('b blue'));
    for (const letter of Object.keys(picture.colours)) assert.ok(e.prompts[0]?.includes(` ${letter} `), letter);
  });

  it('keeps nothing when the model gives no picture', async () => {
    for (const reply of [null, 'I cannot draw']) {
      const e = easel(reply);
      assert.equal(await drawOnce({ rpc: e.rpc, think: e.think, name: 'Willow' }), 'no picture');
      assert.deepEqual(e.kept, []);
    }
  });
});
