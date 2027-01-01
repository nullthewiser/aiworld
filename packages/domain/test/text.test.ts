import assert from 'node:assert/strict';
import { cleanText } from '../src/index.ts';

describe('text from people and models', () => {
  it('drops control and direction-override characters, keeping line breaks and other languages', () => {
    assert.equal(cleanText('  salut\u0007 \u202eé\n¿qué? \u200b', 100), 'salut é\n¿qué?');
  });
  it('keeps the joiner that emoji are built from', () => {
    assert.equal(cleanText('👩\u200d🌾', 100), '👩\u200d🌾');
  });
  it('removes keys', () => {
    assert.equal(cleanText('here sk-abcdefghijkl ok', 100), 'here [removed] ok');
  });
  it('cuts to the length asked for', () => {
    assert.equal(cleanText('abcdef', 3), 'abc');
  });
});
