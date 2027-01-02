import { uniformFloat64 } from 'pure-rand/distribution/uniformFloat64';
import { xoroshiro128plus } from 'pure-rand/generator/xoroshiro128plus';

// Repeatable chance: the same words always give the same number, so nobody can reroll by asking again.
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = ((h ^ text.charCodeAt(i)) + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  return h;
}

/** A repeatable stream of numbers from 0 up to 1. */
export function stream(seed: string): () => number {
  const generator = xoroshiro128plus(hash(seed));
  return () => uniformFloat64(generator);
}

/** Like `stream`, for one-off rolls: the first numbers of near-identical seeds run together, so they are skipped. */
export function roll(seed: string): () => number {
  const next = stream(seed);
  for (let i = 0; i < 6; i++) next();
  return next;
}
