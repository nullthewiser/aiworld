// Your character living their own life while the app is open, thinking with the local model.
import { createMind, type Clock, type Observation, type Store, type World } from '../../../packages/ai/src/mind.ts';
import type { Answer } from '../../../packages/ai/src/router.ts';
import type { PetView } from '../../../packages/domain/src/index.ts';
import type { Game } from './game.ts';

export interface Companion { game: Game; clock: Clock; memory(petId: string): Store; weather(): string | undefined; think(prompt: string): Promise<Answer | null>; saved(): void }

// How soon to notice that the player stopped an action or changed characters.
const LOOK_AGAIN = 15_000;

const first = (game: Game) => (JSON.parse(game.call('me', {})) as { pets: PetView[] }).pets[0]?.id;

function world(options: Companion, petId: string): World {
  const ask = (name: string, input: object) => JSON.parse(options.game.call(name, input)) as PetView;
  return {
    observe() {
      const pet = ask('pet_get', { petId });
      return Promise.resolve({ ...pet, busyUntil: pet.busyUntil ?? 0, weather: options.weather() } as unknown as Observation);
    },
    act(doing, used) {
      const report = used && { inputTokens: used.inputTokens, outputTokens: used.outputTokens };
      const pet = ask('pet_live', { petId, doing, used: report });
      options.saved();
      return Promise.resolve({ busyUntil: Number(pet.busyUntil) });
    },
  };
}

/** Runs the loop of whichever character the player has now, until told to stop. */
export async function accompany(options: Companion, stop: () => boolean): Promise<void> {
  const clock: Clock = { now: () => options.clock.now(), sleep: (ms) => options.clock.sleep(Math.min(ms, LOOK_AGAIN)) };
  while (!stop()) {
    const petId = first(options.game);
    if (petId) {
      const mind = createMind({ world: world(options, petId), clock, store: options.memory(petId), think: (text) => options.think(text) });
      // Failures back off and retry inside the loop, which ends when this character is gone or retires.
      await mind.live(() => undefined, () => stop() || first(options.game) !== petId);
    }
    if (!stop()) await clock.sleep(5000);
  }
}
