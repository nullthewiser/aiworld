// What a character remembers, within a size allowance. When it is full the least important, oldest go first.
import MiniSearch from 'minisearch';

export interface Memory { at: number; text: string; importance: number; /** Their person asked that this one is held on to. */ kept?: boolean }

const HOUR = 3_600_000;
export const sizeOf = (entries: readonly Memory[]) => Buffer.byteLength(JSON.stringify(entries));

export function remember(entries: readonly Memory[], entry: Memory, limit: { bytes: number; halfLifeHours: number }): Memory[] {
  const kept = [...entries, entry];
  const worth = (m: Memory) => (1 + m.importance) * 0.5 ** ((entry.at - m.at) / HOUR / limit.halfLifeHours);
  const weakest = [...kept].sort((a, b) => Number(a.kept === true) - Number(b.kept === true) || worth(a) - worth(b));
  let size = sizeOf(kept);
  for (const gone of weakest) {
    if (size <= limit.bytes) break;
    size -= sizeOf(kept.splice(kept.indexOf(gone), 1)) - 1;
  }
  return kept;
}

export type MemoryChoice = 'keep' | 'release' | 'forget';

/** What their person decided about one memory. Kept ones are the last to go when the allowance is full. */
export const chooseMemory = (entries: readonly Memory[], at: number, choice: MemoryChoice): Memory[] =>
  choice === 'forget' ? entries.filter((m) => m.at !== at) : entries.map((m) => (m.at === at ? { ...m, kept: choice === 'keep' } : m));

/** What comes to mind now: older ones about the same things, then the latest. In the order they happened. */
export function recall(entries: readonly Memory[], about: string, most = { all: 5, related: 2 }): Memory[] {
  const older = entries.slice(0, most.related - most.all);
  const index = new MiniSearch<{ id: number; text: string }>({ fields: ['text'] });
  index.addAll(older.map((m, id) => ({ id, text: m.text })));
  const related = index.search(about).slice(0, most.related).map((hit) => Number(hit.id)).sort((a, b) => a - b);
  // With nothing related, the latest fill the space.
  return [...older.filter((_, i) => related.includes(i)), ...entries.slice(related.length - most.all)];
}
