// Weather from Open-Meteo for a city, never the device's exact position.
import { sceneFor, type Scene } from '@creature/domain';

export interface Weather { scene: Scene; temperature: number; latitude: number; longitude: number; city: string }
interface Place { latitude: number; longitude: number; name: string }
interface Current { temperature_2m: number; weather_code: number; is_day: number }
const json = async <T>(url: string) => (await (await fetch(url)).json()) as T;

export async function loadWeather(city: string): Promise<Weather | undefined> {
  if (!city) return;
  try {
    const place = (await json<{ results?: Place[] }>('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city))).results?.[0];
    if (!place) return;
    const { current: now } = await json<{ current: Current }>(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code,is_day`);
    return { scene: sceneFor(now.weather_code, now.temperature_2m, now.is_day === 1), temperature: now.temperature_2m, latitude: place.latitude, longitude: place.longitude, city: place.name };
  } catch { return; } // offline: keep the default scene
}
