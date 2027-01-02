// Keeps the shared collections. Every rule about them lives in packages/domain.
import * as game from '../../../packages/domain/src/index.ts';
import { roleOf } from './staff.ts';
import { SYSTEM, type Call } from './store.ts';

type Out = game.Rpc['commons_list']['out'];
interface Kept { entries: game.Entry[]; version: string }

const actor = (call: Call): game.Actor => ({ id: call.userId, name: call.username, staff: roleOf(call, call.userId) !== 'player' });

function kept({ nk }: Call, id: string): Kept {
  const found = nk.storageRead([{ collection: 'commons', key: id, userId: SYSTEM }])[0];
  return found ? { entries: (found.value as unknown as { entries: game.Entry[] }).entries, version: found.version } : { entries: [], version: '*' };
}
const record = (id: string, entries: game.Entry[], version: string) =>
  ({ collection: 'commons', key: id, userId: SYSTEM, value: { entries }, version, permissionRead: 0 as const, permissionWrite: 0 as const });
const save = ({ nk }: Call, id: string, entries: game.Entry[], version: string) => {
  nk.storageWrite([record(id, entries, version)]);
};

// Staff agreeing and the coins arriving happen together, so nothing is paid twice.
function reward(call: Call, id: string, entries: game.Entry[], version: string, earned: { userId: string; coins: number }[]): void {
  const wallets = earned.map(({ userId, coins }) => ({ userId, changeset: { coins }, metadata: { earned: id } }));
  call.nk.multiUpdate(null, [record(id, entries, version)], null, wallets, true);
}

// The coins leave and the record appears together, or neither does. A key cannot spend them.
function pay(call: Call, id: string, entries: game.Entry[], version: string, price: number): void {
  if (call.programmatic) throw Error('only a person can do that');
  call.nk.multiUpdate(null, [record(id, entries, version)], null, [{ userId: call.userId, changeset: { coins: -price }, metadata: { built: id } }], true);
}

const shown = (call: Call, rule: game.Collection, entries: game.Entry[], search?: string): Out =>
  ({ entries: game.look(entries, rule, actor(call), search), board: game.board(entries, rule) });

export const townRules = (call: Call): string[] => game.inForce(kept(call, 'votes').entries);

export function list(call: Call, req: Partial<game.Rpc['commons_list']['in']>): Out {
  const id = String(req.collection);
  const rule = game.collection(id);
  return shown(call, rule, kept(call, id).entries, typeof req.search === 'string' ? req.search : '');
}

export function change(call: Call, req: Partial<game.Rpc['commons_do']['in']>): Out {
  const id = String(req.collection);
  const rule = game.collection(id);
  const { entries, version } = kept(call, id);
  const given = req.fields ?? {};
  const next = req.move === 'add'
    ? game.add(entries, rule, actor(call), given, { id: call.nk.uuidv4(), now: call.now })
    : game.act(entries, rule, actor(call), { id: String(req.id), name: String(req.move) }, req.value);
  const price = req.move === 'add' ? game.costOf(rule, given) : 0;
  const earned = req.move === 'add' ? [] : game.payout(next, rule, { id: String(req.id), name: String(req.move) });
  // The version check makes two people acting at once safe: the second write fails and retries.
  if (price) pay(call, id, next, version, price);
  else if (earned.length) reward(call, id, next, version, earned);
  else save(call, id, next, version);
  return shown(call, rule, next);
}

/** What to write along with the character if it lent a hand this turn. */
export function lend(call: Call, pet: game.Pet): ReturnType<typeof record>[] {
  const { entries, version } = kept(call, 'projects');
  const helped = game.lendHand(entries, game.collection('projects'), pet, call.now);
  if (!helped) return [];
  game.record(pet, 'helped', call.now, String(helped.fields.name));
  return [record('projects', entries, version)];
}

const each = (call: Call, visit: (id: string, found: Kept) => void) => {
  for (const id of Object.keys(game.collections)) {
    const found = kept(call, id);
    if (found.entries.length) visit(id, found);
  }
};

export function exported(call: Call): Record<string, game.Entry[]> {
  const out: Record<string, game.Entry[]> = {};
  each(call, (id, { entries }) => { out[id] = game.theirs(entries, call.userId); });
  return out;
}

export function erase(call: Call): void {
  each(call, (id, { entries, version }) => { save(call, id, game.forget(entries, call.userId), version); });
}
