// Keeps the shared collections. Every rule about them lives in packages/domain.
import * as game from '../../../packages/domain/src/index.ts';
import { roleOf } from './staff.ts';
import { gifts } from './usage.ts';
import { SYSTEM, load, petIdsOf, petWrite, type Call } from './store.ts';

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

interface Paid extends Kept { id: string; rule: game.Collection; move: string }

// Free AI for today that goes with the coins.
function tokens(call: Call, { rule, move }: Paid, earned: { userId: string; coins: number }[]) {
  const each = rule.moves[move]?.pays?.ai;
  if (!each) return [];
  return earned.map(({ userId, coins }) => {
    const today = gifts(call, userId);
    return today.write(game.earnAi(today.gifts, coins * each));
  });
}

// Staff agreeing and the coins and free AI arriving happen together, so nothing is paid twice.
function reward(call: Call, paid: Paid, earned: { userId: string; coins: number }[]): void {
  const { id, entries, version } = paid;
  // A correction takes what is still there: coins already spent do not block it.
  // Whoever is being corrected was paid before, so their wallet has coins in it.
  const held = (userId: string) => (call.nk.accountGetId(userId).wallet as { coins: number }).coins;
  const wallets = earned.map(({ userId, coins }) => ({ userId, changeset: { coins: coins < 0 ? Math.max(coins, -held(userId)) : coins }, metadata: { earned: id } }));
  call.nk.multiUpdate(null, [record(id, entries, version), ...tokens(call, paid, earned)], null, wallets, true);
}

type Write = ReturnType<typeof petWrite>;

// The coins and materials leave and the record appears together, or none of it does. A key cannot spend them.
function pay(call: Call, id: string, price: number, writes: (Write | ReturnType<typeof record>)[]): void {
  if (call.programmatic) throw Error('only a person can do that');
  call.nk.multiUpdate(null, writes, null, [{ userId: call.userId, changeset: { coins: -price }, metadata: { built: id } }], true);
}

// The caller's own characters hand over what the build needs.
function materials(call: Call, needed: Record<string, number>): Write[] {
  if (!Object.keys(needed).length) return [];
  const mine = petIdsOf(call, call.userId).map((petId) => load(call, petId));
  const used = game.takeFinds(mine.map((m) => m.pet), needed);
  return mine.filter((m) => used.includes(m.pet)).map((m) => petWrite(m.pet, m.version));
}

const shown = (call: Call, rule: game.Collection, entries: game.Entry[], search?: string): Out =>
  ({ entries: game.look(entries, rule, actor(call), search, call.now), board: game.board(entries, rule) });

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
    ? game.add(entries, rule, actor(call), given, { id: call.nk.uuidv4(), now: call.now, ...(req.id ? { replaces: req.id } : {}) })
    : game.act(entries, rule, actor(call), { id: String(req.id), name: String(req.move), now: call.now }, req.value);
  const price = req.move === 'add' ? game.costOf(rule, given) : 0;
  const earned = req.move === 'add' ? [] : game.payout(next, rule, { id: String(req.id), name: String(req.move) });
  // The version check makes two people acting at once safe: the second write fails and retries.
  if (price) pay(call, id, price, [record(id, next, version), ...materials(call, game.findsFor(rule, given))]);
  else if (earned.length) reward(call, { id, entries: next, version, rule, move: String(req.move) }, earned);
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

export const contributionTotals = (call: Call): game.Tally[] => game.contributed(kept(call, 'contributions').entries);
