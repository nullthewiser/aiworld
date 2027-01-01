import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { cleanText } from '../src/index.ts';

describe('text from players', () => {
  it('loses what hides or reorders it', () => {
    assert.equal(cleanText(' hi\u202E there\u200B\u0000 '), 'hi there');
  });
  it('keeps new lines, tabs, accents and emoji', () => {
    assert.equal(cleanText('e\u0301t\u00e9\n\t\u{1F98A}'), '\u00e9t\u00e9\n\t\u{1F98A}');
  });
  it('can leave nothing', () => {
    assert.equal(cleanText('\u200B\u2060'), '');
  });
});
