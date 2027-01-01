// Roles, sanctions and site switches. What each role may do is decided in packages/domain.
import * as game from '../../../packages/domain/src/index.ts';
import { SYSTEM, type Call } from './store.ts';

export interface Sanction { until: number; reason: string; banned: boolean; banRequestedBy?: string; banReason?: string }

export const record = (collection: string, key: string, value: object, userId = SYSTEM): nkruntime.StorageWriteRequest =>
  ({ collection, key, userId, value: value as Record<string, unknown>, permissionRead: 0, permissionWrite: 0 });

const read = ({ nk }: Call, collection: string, key: string): Record<string, unknown> | undefined =>
  nk.storageRead([{ collection, key, userId: SYSTEM }])[0]?.value;

/** Accounts named in ADMINS are admins; everyone else has the role an admin gave them. */
export function roleOf(call: Call, userId: string): game.Role {
  const id = call.nk.accountGetId(userId).customId;
  if (id && call.admins.includes(id)) return 'admin';
  const given = read(call, 'staff', userId)?.role;
  return game.isRole(given) ? given : 'player';
}

export const sanctionOf = (call: Call, userId: string): Sanction =>
  (read(call, 'sanctions', userId) as unknown as Sanction | undefined) ?? { until: 0, reason: '', banned: false };

export const siteOf = (call: Call): game.Site => (read(call, 'settings', 'site') as unknown as game.Site | undefined) ?? { announcement: '', readOnly: false };

/** Refuses the call before it starts: limited keys, suspended players and a read-only site. */
export function gate(call: Call, rpc: string): void {
  if (call.programmatic && !game.scriptMay(rpc)) throw Error('an API key cannot do this; sign in instead');
  if (game.allowedWhenReadOnly(rpc)) return;
  if (sanctionOf(call, call.userId).until > call.now) throw Error('your account is suspended');
  if (siteOf(call).readOnly && roleOf(call, call.userId) === 'player') throw Error('the world is read-only for now');
}

/** Remembers that this account is also driven by a script, so others can be told. */
export function markScripted({ nk, userId, now }: Call): void {
  nk.storageWrite([record('flags', 'script', { at: now }, userId)]);
}
