// What each character remembers, one file each, so deleting the account can remove them.
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Memory } from '../../../packages/ai/src/memory.ts';
import { saved } from './save.ts';

export function memories(folder: string) {
  return {
    of(petId: string) {
      const file = saved<Memory[]>(join(folder, `memory-${petId}.json`));
      return { load: () => file.load() ?? [], save: (entries: Memory[]) => { file.save(entries); } };
    },
    forget(): void {
      for (const name of readdirSync(folder)) if (name.startsWith('memory-')) rmSync(join(folder, name));
    },
  };
}
