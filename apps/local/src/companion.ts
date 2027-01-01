// Your character living their own life while the app is open, thinking with the local model.
import { createMind, type Clock, type Observation, type Store, type World } from '../../../packages/ai/src/mind.ts';
import type { Answer } from '../../../packages/ai/src/router.ts';
import type { PetView } from '../../../packages/domain/src/index.ts';
import type { Game } from './game.ts';

export interface Companion { game: Game; clock: Clock; store: Store; think(prompt: string): Promise<Answer | null>; saved(): void }

const first = (game: Game) => (JSON.parse(game.call('me', {})) as { pets: PetView[] }).pets[0]?.id;

function world(options: Companion, petId: string): World {
  const ask = (name: string, input: object) => JSON.parse(options.game.call(name, input)) as PetView;
  return {
    observe() {
      const pet = ask('pet_get', { petId });
      return Promise.resolve({ ...pet, busyUntil: pet.busyUntil ?? 0 } as unknown as Observation);
    },
    act(doing, used) {
      const report = used && { inputTokens: used.inputTokens, outputTokens: used.outputTokens };
      const pet = ask('pet_live', { petId, doing, used: report });
      options.saved();
      return Promise.resolve({ busyUntil: Number(pet.busyUntil) });
    },
  };
}

/** Waits for a first character, then runs their loop until told to stop. */
export async function accompany(options: Companion, stop: () => boolean): Promise<void> {
  let petId = first(options.game);
  while (!petId) {
    if (stop()) return;
    await options.clock.sleep(5000);
    petId = first(options.game);
  }
  const mind = createMind({ world: world(options, petId), clock: options.clock, store: options.store, think: (text) => options.think(text) });
  // Failures back off and retry inside the loop.
  await mind.live(() => undefined, stop);
}
