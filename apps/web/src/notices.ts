// What is worth telling someone about while the app is open: compared between two looks at the server.
import { mind, moments, type Me } from '@creature/domain';

export interface Notice { key: 'invite' | 'friend' | 'needs' | 'work' | 'moment'; name: string }

/** Only changes count, so the first look says nothing. */
export function news(before: Me | undefined, after: Me): Notice[] {
  if (!before) return [];
  const invites = after.invites.filter((i) => !before.invites.some((old) => old.petId === i.petId));
  const requests = after.friends.filter((f) => f.state === 2 && !before.friends.some((old) => old.userId === f.userId && old.state === 2));
  const low = (pet: Me['pets'][number] | undefined) => Object.values(pet?.needs ?? {}).some((v) => v < mind.urgentBelow);
  const hungry = after.pets.filter((p) => low(p) && !low(before.pets.find((old) => old.id === p.id)));
  const telling: (string | undefined)[] = moments.alerts;
  const moved = after.pets.filter((p) => {
    const was = before.pets.find((old) => old.id === p.id)?.mood;
    return was !== undefined && was !== p.mood && telling.includes(p.mood);
  });
  const work = (after.waiting ?? 0) > (before.waiting ?? 0) ? [{ key: 'work' as const, name: String(after.waiting) }] : [];
  return [
    ...work,
    ...invites.map((i) => ({ key: 'invite' as const, name: i.petName })),
    ...requests.map((f) => ({ key: 'friend' as const, name: f.username })),
    ...hungry.map((p) => ({ key: 'needs' as const, name: p.name })),
    ...moved.map((p) => ({ key: 'moment' as const, name: p.name })),
  ];
}

/** The browser's (or Electron's) notifications, when this device has them. */
export type Notifier = (new (title: string) => unknown) & { permission: string; requestPermission(): Promise<string> };
export const notifier = (): Notifier | undefined => (globalThis as { Notification?: Notifier }).Notification;

export function announce(notices: Notice[], say: (notice: Notice) => string, to: Notifier | undefined): void {
  if (to?.permission !== 'granted') return;
  for (const notice of notices) Reflect.construct(to, [say(notice)]);
}

/** Turning notifications on asks the device first; the answer is what the switch ends up showing. */
export async function allowed(to: Notifier | undefined): Promise<boolean> {
  return to !== undefined && (to.permission === 'granted' || await to.requestPermission() === 'granted');
}
