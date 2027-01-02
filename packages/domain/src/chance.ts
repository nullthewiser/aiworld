// Repeatable chance: the same words always give the same number, so nobody can reroll by asking again.
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = ((h ^ text.charCodeAt(i)) + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  return h;
}

/** A repeatable stream of numbers from 0 up to 1. */
export function stream(seed: string): () => number {
  let state = hash(seed);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
