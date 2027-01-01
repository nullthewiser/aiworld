import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { nextTick } from 'vue';

describe('device settings', () => {
  it('reads what was saved and keeps changes', async () => {
    const { saved, settings } = await import('../src/settings.ts');
    assert.equal(saved({ getItem: () => JSON.stringify({ city: 'Brandon' }) }).city, 'Brandon');
    settings.weather = !settings.weather;
    await nextTick();
    assert.equal((JSON.parse(localStorage.getItem('settings') ?? '{}') as { weather: boolean }).weather, settings.weather);
  });
  it('still works when storage is unavailable or empty', async () => {
    const { saved, keep } = await import('../src/settings.ts');
    const refuse = () => { throw new Error('blocked'); };
    assert.deepEqual(saved({ getItem: refuse }), {});
    assert.deepEqual({ ...saved({ getItem: () => null }) }, {});
    assert.doesNotThrow(() => { keep({ setItem: refuse }, { city: 'Gimli' }); });
  });
});
