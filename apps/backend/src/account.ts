// A player's own data: taking a copy of it, and removing the account.
// Moderation records (reports, sanctions, audit) are kept, so deleting cannot undo or escape them.
import * as game from '../../../packages/domain/src/index.ts';
import * as commons from './commons.ts';
import * as market from './market.ts';
import { roleOf, sanctionOf } from './staff.ts';
import { SYSTEM, load, petIdsOf, petWrite, userId, type Call } from './store.ts';

const OWNED = ['links', 'invites', 'prefs', 'ai_usage', 'ai_gift', 'ai_link', 'connect', 'ai_cache', 'flags', 'bag', 'payouts', 'profile'] as const;

const owned = ({ nk, userId: id }: Call, collection: string) =>
  (nk.storageList(id, collection, 100).objects ?? []).map((o) => ({ key: o.key, value: o.value }));

// The sealed provider key is a secret, not information about the player.
function withoutSealed(value: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) if (key !== 'sealed') out[key] = value[key];
  return out;
}

// A shared character holds other people's care history too; only the caller's part is theirs.
function petData(call: Call, petId: string): object {
  const { pet } = load(call, petId);
  const guardians = pet.guardians.filter((g) => g.userId === call.userId);
  const heard = (pet.heard ?? []).filter((h) => h.by === call.userId);
  return { ...pet, guardians, heard, invites: [], seen: {}, proposals: [] };
}

export function exportData(call: Call): game.AccountExport {
  const stored: game.AccountExport['stored'] = {};
  for (const c of OWNED) stored[c] = owned(call, c).map((o) => ({ key: o.key, value: withoutSealed(o.value) }));
  return {
    exportedAt: call.now,
    account: JSON.parse(call.nk.accountExportId(call.userId)) as object,
    pets: petIdsOf(call, call.userId).map((id) => petData(call, id)),
    stored,
    shared: commons.exported(call),
    market: market.exported(call),
  };
}

// A shared character stays with the others; one nobody else looks after goes with its owner.
function release(call: Call, petId: string): void {
  const { pet, version } = load(call, petId);
  if (pet.guardians.length > 1) {
    game.leave(pet, call.userId);
    const seen: Record<string, number> = {};
    for (const key of Object.keys(pet.seen)) if (key !== 'visit:' + call.userId) seen[key] = Number(pet.seen[key]);
    pet.seen = seen;
    pet.heard = (pet.heard ?? []).filter((h) => h.by !== call.userId);
    call.nk.storageWrite([petWrite(pet, version)]);
    return;
  }
  const invites = pet.invites.map((i) => ({ collection: 'invites', key: pet.id, userId: i.userId }));
  call.nk.storageDelete([...invites, { collection: 'pets', key: pet.id, userId: SYSTEM }, { collection: 'ai_pet_usage', key: pet.id, userId: SYSTEM }]);
}

// Invitations this player has not answered are still written on other people's characters.
function withdraw(call: Call): void {
  for (const { key } of owned(call, 'invites')) {
    const { pet, version } = load(call, key);
    pet.invites = pet.invites.filter((i) => i.userId !== call.userId);
    call.nk.storageWrite([petWrite(pet, version)]);
  }
}

export function erase(call: Call, req: { confirm?: unknown }): object {
  if (userId(call, req.confirm) !== call.userId) throw Error('type your own friend code to confirm');
  const sanction = sanctionOf(call, call.userId);
  if (sanction.banRequestedBy || sanction.until > call.now) throw Error('your account is under moderation and cannot be deleted yet');
  if (roleOf(call, call.userId) !== 'player') throw Error('give up your staff role first');
  commons.erase(call);
  market.erase(call);
  withdraw(call);
  for (const petId of petIdsOf(call, call.userId)) release(call, petId);
  for (const collection of OWNED) call.nk.storageDelete(owned(call, collection).map((o) => ({ collection, key: o.key, userId: call.userId })));
  // Removes the wallet, friends and leaderboard entry with the account.
  call.nk.accountDeleteId(call.userId, false);
  return {};
}
