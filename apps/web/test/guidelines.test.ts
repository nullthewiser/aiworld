import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'mocha';
import { messages } from '../src/messages.ts';

const written = readFileSync(new URL('../../../docs/guidelines.md', import.meta.url), 'utf8');
const shown = (lang: keyof typeof messages) => Object.values(messages[lang].lookUp.guidelines);

it('the guidelines in the app are the ones written down, in every language', () => {
  const numbered = written.split('\n').filter((line) => line[1] === '.').map((line) => line.slice(3));
  assert.deepEqual(shown('en').flat(), numbered);
  for (const lang of ['es', 'fr'] as const) assert.deepEqual(shown(lang).map((group) => group.length), shown('en').map((group) => group.length), lang);
});
