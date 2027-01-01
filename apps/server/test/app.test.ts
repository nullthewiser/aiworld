import { describe, it } from 'mocha';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { buildApp } from '../app.ts';

describe('server', () => {
  it('serves the animal state', async () => {
    mkdirSync(new URL('../../web/dist', import.meta.url), { recursive: true });
    process.env.AI_CONFIG = 'off';
    const app = await buildApp();
    const res = await app.inject('/api/state');
    assert.equal(res.statusCode, 200);
    assert.ok('needs' in res.json());
    await app.close();
  });
});
