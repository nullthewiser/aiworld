// What a character wears in the town: the pack body chosen for them, or else the one for their kind.
import { bodies } from '@creature/domain';
import type { Look } from './actor.ts';
import looks from './characters.json' with { type: 'json' };

export function lookOf({ body, species }: { body?: string; species?: string }, mood?: string): Look | undefined {
  const chosen: Look | undefined = bodies.find((b) => b.model === body) ?? (looks as Record<string, Look>)[species ?? ''];
  return chosen && { ...chosen, idle: chosen.moods?.[mood ?? ''] ?? chosen.idle };
}
