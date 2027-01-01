// Locality and weather, driven by ../rules/world.json. Detection uses only what the device already knows.
import jsonLogic from 'json-logic-js';
import world from '../rules/world.json' with { type: 'json' };

export { world };

export interface Locality { language: string; units: 'celsius' | 'fahrenheit'; city: string }
export function detectLocality(locale: string, timeZone: string): Locality {
  const parts = locale.split('-');
  const region = parts.filter((p) => /^[A-Z]{2}$/.test(p))[0] ?? '';
  const zone = timeZone.split('/');
  return {
    language: parts[0] && world.languages.indexOf(parts[0]) >= 0 ? parts[0] : 'en',
    units: world.fahrenheitRegions.indexOf(region) >= 0 ? 'fahrenheit' : 'celsius',
    city: zone.length > 1 && zone[0] !== 'Etc' ? (zone[zone.length - 1] ?? '').replace(/_/g, ' ') : '',
  };
}

export interface Scene { name: string; sky: string; ground: string; particles?: string; light: number; night: boolean }
// temperature is in Celsius; code is a WMO weather code.
export function sceneFor(code: number, temperature: number, isDay: boolean): Scene {
  const rule = world.weather.filter((w) => jsonLogic.apply(w.when as any, { code, temperature }))[0];
  if (!rule) throw new Error('world rules need a default weather entry');
  return { name: rule.name, ground: rule.ground, particles: rule.particles, sky: isDay ? rule.sky : world.night.sky, light: isDay ? 2 : world.night.light, night: !isDay };
}
