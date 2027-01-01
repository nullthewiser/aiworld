import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { nextTick } from 'vue';

describe('device settings', () => {
  it('keeps changes on this device', async () => {
    const { settings } = await import('../src/settings.ts');
    settings.weather = !settings.weather;
    await nextTick();
    assert.equal((JSON.parse(localStorage.getItem('settings') ?? '{}') as { weather: boolean }).weather, settings.weather);
  });
});
