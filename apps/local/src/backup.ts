// A whole copy of the game on this computer, to keep safe or to move to another one. Keys are not in it.
import { join } from 'node:path';
import { z } from 'zod';
import { createGame } from './game.ts';
import type { memories } from './memories.ts';
import { LocalNakama, type Snapshot } from './nk.ts';
import { saved } from './save.ts';

// The format of saved games. Raise it when an older app could no longer read one correctly.
export const SAVE_VERSION = 1;

const pairs = <T extends z.ZodType>(value: T) => z.array(z.tuple([z.string(), value]));
const game = z.object({
  objects: pairs(z.object({ value: z.record(z.string(), z.unknown()), version: z.string() })),
  wallets: pairs(z.number()), names: pairs(z.string()), ids: pairs(z.string()), scores: pairs(z.number()),
  edges: pairs(pairs(z.number())), banned: z.array(z.string()),
});
// A character's id names the file its memories go in, so nothing but an id is accepted.
const file = z.object({
  format: z.literal('aiworld-backup'), version: z.number(), game,
  memories: z.record(z.string().regex(/^[\w-]+$/), z.array(z.object({ at: z.number(), text: z.string(), importance: z.number(), kept: z.boolean().optional() }))),
});
export type Backup = z.infer<typeof file>;

const NOT_OURS = 'that file is not an AIWorld backup';

function read(given: unknown): Backup {
  const found = file.safeParse(given);
  if (!found.success) throw new Error(NOT_OURS);
  if (found.data.version > SAVE_VERSION) throw new Error('that backup was made by a newer version of the app');
  // Try it out first: the game has to open with it before anything here is replaced.
  try {
    const trial = new LocalNakama(() => ({ code: 503, body: '' }));
    trial.restore(found.data.game);
    createGame(trial, {}).call('me', {});
  } catch {
    throw new Error(NOT_OURS);
  }
  return found.data;
}

export function backups(folder: string, nk: LocalNakama, memory: ReturnType<typeof memories>, keep: () => void) {
  const pets = () => (JSON.parse(createGame(nk, {}).call('me', {})) as { pets: { id: string }[] }).pets;

  function take(): Backup {
    const held = Object.fromEntries(pets().map(({ id }) => [id, memory.of(id).load()]));
    return { format: 'aiworld-backup', version: SAVE_VERSION, game: nk.snapshot() satisfies Snapshot, memories: held };
  }

  /** Replaces the game here. What was here is written beside it first, as a backup that can be restored. */
  function put(given: unknown): void {
    const next = read(given);
    saved<Backup>(join(folder, 'before-restore.json')).save(take());
    memory.forget();
    nk.restore(next.game);
    for (const [id, entries] of Object.entries(next.memories)) memory.of(id).save(entries);
    keep();
  }

  return { take, put };
}
export type Backups = ReturnType<typeof backups>;
