import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { loadWeather } from '../src/weather.ts';

describe('weather', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; });
  const serve = (results: unknown[] | undefined) => {
    globalThis.fetch = ((url: string) => Promise.resolve(new Response(JSON.stringify(url.includes('geocoding')
      ? { results }
      : { current: { temperature_2m: -20, weather_code: 71, is_day: 1 } })))) as typeof fetch;
  };

  it('reads the weather for a city', async () => {
    serve([{ latitude: 49.9, longitude: -97.1, name: 'Winnipeg' }]);
    const weather = await loadWeather('Winnipeg');
    assert.equal(weather?.city, 'Winnipeg');
    assert.equal(weather.temperature, -20);
    assert.equal(weather.scene.night, false);
  });
  it('gives nothing without a city, for an unknown one, or offline', async () => {
    assert.equal(await loadWeather(''), undefined);
    serve(undefined);
    assert.equal(await loadWeather('Nowhere'), undefined);
    globalThis.fetch = () => Promise.reject(new Error('offline'));
    assert.equal(await loadWeather('Winnipeg'), undefined);
  });
});
