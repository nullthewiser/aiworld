// What the screens know that the rules do not: the weather, if the player turned it on. Held only while running.
import { world } from '../../../packages/domain/src/index.ts';

export function surroundings() {
  let weather: string | undefined;
  return {
    weather: () => weather,
    /** Only known kinds of weather are taken, so nothing else reaches the character's thoughts this way. */
    tell(seen: { name?: unknown; temperature?: unknown } | undefined): void {
      const known = world.weather.find((w) => w.name === seen?.name);
      const degrees = typeof seen?.temperature === 'number' ? seen.temperature : Number.NaN;
      weather = known && Number.isFinite(degrees) ? `${known.name}, ${String(Math.round(degrees))} degrees Celsius` : undefined;
    },
  };
}
export type Surroundings = ReturnType<typeof surroundings>;
