import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'mocha';
import { vocabulary } from '../src/events.ts';

describe('the shared vocabulary', () => {
  const page = readFileSync(new URL('../../../docs/events.md', import.meta.url), 'utf8');

  it('is all written down for people who build on it', () => {
    const { events, actions } = vocabulary();
    assert.ok(events.length && actions.length);
    for (const name of [...events, ...actions]) assert.ok(page.includes(`\`${name}\``), name);
  });
});
