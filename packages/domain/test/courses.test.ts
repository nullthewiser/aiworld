import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { certificates, lessonsLeft, suggestedCourse } from '../src/index.ts';

describe('courses', () => {
  it('give a certificate only once every lesson is done', () => {
    assert.deepEqual(certificates({ lessons: { learning: 2 } }), []);
    assert.deepEqual(certificates({ lessons: { learning: 3 } }), ['apprentice']);
    assert.equal(lessonsLeft({ lessons: { crafting: 5, learning: 3 } }, 'maker'), 1);
  });
  it('suggest the nearest one not yet held', () => {
    assert.deepEqual(suggestedCourse({ lessons: {} }), { course: 'apprentice', left: 3 });
    assert.deepEqual(suggestedCourse({ lessons: { learning: 3, crafting: 5 } }), { course: 'maker', left: 1 });
  });
});
