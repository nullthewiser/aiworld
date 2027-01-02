// Who may do what. The roles are data in ../rules/access.json; CASL answers the questions, on the server and in screens.
import { createMongoAbility, type RawRuleOf, type MongoAbility } from '@casl/ability';
import access from '../rules/access.json' with { type: 'json' };

export { access };
export type Role = keyof typeof access.roles;
export type Deed = 'manage' | 'read' | 'resolve' | 'suspend' | 'requestBan' | 'ban' | 'assign' | 'update';
export type Thing = 'Report' | 'Player' | 'Audit' | 'Staff' | 'Site' | 'all';

export const isRole = (name: unknown): name is Role => typeof name === 'string' && Object.keys(access.roles).includes(name);

export const abilityFor = (role: Role): MongoAbility<[Deed, Thing]> =>
  createMongoAbility<[Deed, Thing]>(access.roles[role] as RawRuleOf<MongoAbility<[Deed, Thing]>>[]);

/** An API key may only do the everyday things listed for scripts. */
export const keyScopes: Record<string, string[]> = access.keyScopes;

/** A key may do only what its owner ticked. A call with several moves is listed as "call:move". */
export function keyMay(held: readonly string[], rpc: string, move?: string): boolean {
  const wanted = move === undefined ? rpc : `${rpc}:${move}`;
  return held.some((scope) => (Object.prototype.hasOwnProperty.call(keyScopes, scope) ? keyScopes[scope] : undefined)?.includes(wanted) === true);
}
export const allowedWhenReadOnly = (rpc: string): boolean => access.readOnly.includes(rpc);
