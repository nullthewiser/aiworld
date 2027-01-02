// Storage and social lookups. The rules live in packages/domain; this only reads and writes.
import * as game from '../../../packages/domain/src/index.ts';

export const SYSTEM = '00000000-0000-0000-0000-000000000000';
export const BOARD = 'care_points';
/** How often everyone's characters have spent time at each place. */
export const TOWN_VISITS = { collection: 'town', key: 'visits', userId: SYSTEM };

/** Who is calling, and when. Passed in so tests can supply their own server and clock. */
export interface Call {
  nk: nkruntime.Nakama; userId: string; username: string; now: number;
  /** Made with an API key rather than by a signed-in person. */
  programmatic: boolean;
  /** What the key's owner allowed it to do. */
  scopes: string[];
  /** Account ids that are always admins. */
  admins: string[];
  /** Server settings, such as where the platform’s AI is. */
  env: Record<string, string | undefined>;
}
export interface Loaded { pet: game.Pet; version: string }

export function load({ nk }: Call, petId: unknown): Loaded {
  if (typeof petId !== 'string' || !petId) throw Error('petId is required');
  const found = nk.storageRead([{ collection: 'pets', key: petId, userId: SYSTEM }])[0];
  if (!found) throw Error('no such pet');
  return { pet: found.value as unknown as game.Pet, version: found.version };
}

// The version check makes two guardians acting at once safe: the second write fails and retries.
export const petWrite = (pet: game.Pet, version: string): nkruntime.StorageWriteRequest =>
  ({ collection: 'pets', key: pet.id, userId: SYSTEM, value: pet, version, permissionRead: 0, permissionWrite: 0 });
export const link = (userId: string, petId: string): nkruntime.StorageWriteRequest =>
  ({ collection: 'links', key: petId, userId, value: { petId }, permissionRead: 1, permissionWrite: 0 });

export function petIdsOf({ nk }: Call, userId: string): string[] {
  return (nk.storageList(userId, 'links', 10).objects ?? []).map((o) => o.key);
}

export function userId({ nk }: Call, username: unknown): string {
  const found = typeof username === 'string' && username ? nk.usersGetUsername([username])[0] : undefined;
  if (!found) throw Error('no such user');
  return found.userId;
}

// Nakama's friend list is the source of truth for friends (state 0) and blocks (state 3).
export function friendsOf({ nk }: Call, of: string, state?: number): nkruntime.Friend[] {
  const all: nkruntime.Friend[] = [];
  let cursor: string | undefined;
  do {
    const page = nk.friendsList(of, 100, state, cursor);
    all.push(...(page.friends ?? []));
    cursor = page.cursor;
  } while (cursor);
  return all;
}

const listed = (call: Call, of: string, other: string, state: number) => friendsOf(call, of, state).some((f) => f.user?.userId === other);

export function relation(call: Call, pet: game.Pet, other: string): game.Relation {
  const blocked = pet.guardians.some((g) => listed(call, g.userId, other, 3) || listed(call, other, g.userId, 3));
  return { blocked, friend: !blocked && pet.guardians.some((g) => listed(call, g.userId, other, 0)) };
}

export const isGuardian = (pet: game.Pet, id: string) => pet.guardians.some((g) => g.userId === id);

export function view(pet: game.Pet, call: Call): game.PetView {
  const { now } = call;
  game.advance(pet, now);
  const shared = { id: pet.id, name: pet.name, kind: pet.kind, species: pet.species, color: pet.color, body: pet.body, stage: game.stage(pet, now), ageDays: game.ageDays(pet, now),
    temperament: game.temperament(pet), manners: game.manners(pet), leaning: game.leanings(pet)[0] as string, form: game.form(pet, now), retired: game.retired(pet, now), achievements: pet.achievements };
  if (!isGuardian(pet, call.userId)) return shared;
  return { ...shared, skills: game.skillLevels(pet), familiar: game.familiarPlaces(pet), asks: game.asking(pet), life: pet.life ?? {}, mood: game.mood(pet), festival: game.festival(now), event: game.worldEvent(now), calling: pet.calling, routine: game.routineFor(pet), told: game.toldLimits(pet), certificates: game.certificates(pet), nextCourse: game.suggestedCourse(pet), favourite: game.favourite(pet), diary: pet.diary ?? [], scene: game.scene(pet, now), companions: pet.companions ?? [], history: game.must(pet.history), season: game.season(now), here: pet.at ? game.condition(pet.at, now) : undefined, wild: game.wild(pet, now), settings: pet.settings, proposals: pet.proposals, environment: pet.environment, needs: pet.needs, purse: pet.purse, jobReadyAt: pet.jobReadyAt, doing: pet.doing, busyUntil: pet.busyUntil, at: pet.at, pace: pet.pace ?? game.defaultPace(), loop: pet.loop ?? [], heard: game.heardFrom(pet, call.userId, now),
    arrangement: pet.arrangement, parentFactor: game.parentFactor(pet, now), guardians: pet.guardians.map((g) => ({ userId: g.userId, share: g.share })) };
}

export function score({ nk, userId: id, username }: Call, points: number): void {
  if (points <= 0) return;
  // Appearing on the leaderboard is opt-in.
  if (optedIn(nk, id)) nk.leaderboardRecordWrite(BOARD, id, username, points);
}

export const optedIn = (nk: nkruntime.Nakama, id: string): boolean =>
  nk.storageRead([{ collection: 'prefs', key: 'privacy', userId: id }])[0]?.value.leaderboard === true;
