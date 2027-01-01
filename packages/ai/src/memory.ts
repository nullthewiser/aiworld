// What a character remembers, within a size allowance. When it is full the least important, oldest go first.
export interface Memory { at: number; text: string; importance: number }

const HOUR = 3_600_000;
export const sizeOf = (entries: readonly Memory[]) => Buffer.byteLength(JSON.stringify(entries));

export function remember(entries: readonly Memory[], entry: Memory, limit: { bytes: number; halfLifeHours: number }): Memory[] {
  const kept = [...entries, entry];
  const worth = (m: Memory) => (1 + m.importance) * 0.5 ** ((entry.at - m.at) / HOUR / limit.halfLifeHours);
  const weakest = [...kept].sort((a, b) => worth(a) - worth(b));
  let size = sizeOf(kept);
  for (const gone of weakest) {
    if (size <= limit.bytes) break;
    const [removed] = kept.splice(kept.indexOf(gone), 1);
    size -= sizeOf(removed ? [removed] : []) - 1;
  }
  return kept;
}
