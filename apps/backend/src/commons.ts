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
const save = ({ nk }: Call, id: string, entries: game.Entry[], version?: string) => {
  nk.storageWrite([{ collection: 'commons', key: id, userId: SYSTEM, value: { entries }, ...(version === undefined ? {} : { version }), permissionRead: 0, permissionWrite: 0 }]);
};

const shown = (call: Call, rule: game.Collection, entries: game.Entry[], search?: string): Out =>
  ({ entries: game.look(entries, rule, actor(call), search), board: game.board(entries, rule) });

export function list(call: Call, req: Partial<game.Rpc['commons_list']['in']>): Out {
  const id = String(req.collection);
  const rule = game.collection(id);
  return shown(call, rule, kept(call, id).entries, typeof req.search === 'string' ? req.search : '');
}

export function change(call: Call, req: Partial<game.Rpc['commons_do']['in']>): Out {
  const id = String(req.collection);
  const rule = game.collection(id);
  const { entries, version } = kept(call, id);
  const next = req.move === 'add'
    ? game.add(entries, rule, actor(call), req.fields ?? {}, { id: call.nk.uuidv4(), now: call.now })
    : game.act(entries, rule, actor(call), { id: String(req.id), name: String(req.move) }, req.value);
  // The version check makes two people acting at once safe: the second write fails and retries.
  save(call, id, next, version);
  return shown(call, rule, next);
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
