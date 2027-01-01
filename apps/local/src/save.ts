// Saved games. Written beside the old file and swapped in, so a crash cannot leave half a file.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import writeFileAtomic from 'write-file-atomic';

export function saved<T>(file: string) {
  return {
    load(): T | undefined {
      try {
        return JSON.parse(readFileSync(file, 'utf8')) as T;
      } catch (error) {
        // A damaged file is reported rather than silently replaced with an empty game.
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
        throw error;
      }
    },
    save(data: T): void {
      mkdirSync(dirname(file), { recursive: true });
      writeFileAtomic.sync(file, JSON.stringify(data), { mode: 0o600 });
    },
  };
}
