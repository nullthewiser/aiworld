// What happens to a character, named once. Kept as a diary, and handed to other systems as CloudEvents.
import events from '../rules/events.json' with { type: 'json' };
import type { Happening, Pet } from './pet.ts';

export type HappeningType = 'born' | 'befriended' | 'young' | 'went';

export function record(pet: Pet, type: HappeningType, at: number, about = ''): void {
  pet.diary = [...(pet.diary ?? []), { type, at, about }].slice(-events.keep);
}

/** The shape of CloudEvents 1.0, for webhooks, queues and logs. */
export interface CloudEvent { specversion: '1.0'; id: string; source: string; type: string; subject: string; time: string; data: { about: string } }

export const cloudEvent = (pet: Pet, happening: Happening): CloudEvent => ({
  specversion: '1.0',
  id: `${pet.id}-${happening.type}-${happening.at}`,
  source: events.source,
  type: events.prefix + happening.type,
  subject: pet.id,
  time: new Date(happening.at).toISOString(),
  data: { about: happening.about },
});
