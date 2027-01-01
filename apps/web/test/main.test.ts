// The app's start-up: styles and screens are stand-ins, the rest is real.
import './dom.ts';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { describe, it } from 'mocha';
import { nextTick } from 'vue';

const empty = 'export default { render: () => null };';
registerHooks({
  load: (url, context, next) => (url.endsWith('.css') || url.endsWith('.vue') ? { format: 'module', source: empty, shortCircuit: true } : next(url, context)),
});

describe('app start-up', () => {
  it('mounts the screens and follows the chosen language', async () => {
    const host = document.createElement('div');
    host.id = 'app';
    document.body.append(host);
    await import('../src/main.ts');
    const { settings } = await import('../src/settings.ts');
    settings.language = 'fr';
    await nextTick();
    assert.equal(document.documentElement.lang, 'fr');
  });
});
