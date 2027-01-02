// An in-memory stand-in for the parts of Nakama the module uses.
import { createHash, randomUUID } from 'node:crypto';
import type { Call } from '../src/store.ts';

interface Stored { value: Record<string, unknown>; version: string }
interface Edge { user: { userId: string; username: string }; state: number }

export class FakeServer {
  readonly objects = new Map<string, Stored>();
  readonly wallets = new Map<string, number>();
  readonly names = new Map<string, string>();
  readonly scores = new Map<string, number>();
  private readonly edges = new Map<string, Map<string, number>>();

  player(username: string): string {
    const id = randomUUID();
    this.names.set(id, username);
    this.wallets.set(id, 50);
    return id;
  }

  readonly banned = new Set<string>();
  readonly admins: string[] = [];
  readonly env: Record<string, string> = {};
  /** What the pretend model provider was asked, and what it answers. */
  readonly asked: { url: string; headers: Record<string, string>; body: string }[] = [];
  answer: { code: number; body: string } = { code: 200, body: JSON.stringify({ choices: [{ message: { content: ' Hello! ' } }], usage: { prompt_tokens: 100, completion_tokens: 20 } }) };

  httpRequest(url: string, _method: string, headers: Record<string, string>, body: string) {
    this.asked.push({ url, headers, body });
    return this.answer;
  }

  sha256Hash = (text: string) => createHash('sha256').update(text).digest('hex');
  // Reversible stand-ins; the real server uses AES.
  aes256Encrypt = (text: string, key: string) => Buffer.from(key + text).toString('base64');
  aes256Decrypt = (text: string, key: string) => Buffer.from(text, 'base64').toString().slice(key.length);

  call(userId: string, now = Date.UTC(2027, 0, 1), programmatic = false): Call {
    return { nk: this as unknown as nkruntime.Nakama, userId, username: this.names.get(userId) ?? '', now, programmatic, scopes: programmatic ? ['look', 'care'] : [], admins: this.admins, env: this.env };
  }

  uuidv4 = () => randomUUID();

  private key = (r: { collection: string; key: string; userId?: string }) => `${r.collection}/${r.userId ?? ''}/${r.key}`;

  storageRead(reads: { collection: string; key: string; userId: string }[]) {
    return reads.flatMap((r) => {
      const found = this.objects.get(this.key(r));
      // A copy, as a real store gives: a change that is never written must not look saved.
      return found ? [{ ...structuredClone(found), userId: r.userId }] : [];
    });
  }

  storageWrite(writes: { collection: string; key: string; userId: string; value: object }[]) {
    for (const w of writes) this.objects.set(this.key(w), { value: structuredClone(w.value) as Record<string, unknown>, version: randomUUID() });
  }

  storageDelete(keys: { collection: string; key: string; userId: string }[]) {
    for (const k of keys) this.objects.delete(this.key(k));
  }

  storageList(userId: string, collection: string) {
    const prefix = `${collection}/${userId}/`;
    return { objects: [...this.objects].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => ({ key: k.slice(prefix.length), value: structuredClone(v.value) })) };
  }

  multiUpdate(_accounts: unknown, writes: Parameters<FakeServer['storageWrite']>[0], deletes: Parameters<FakeServer['storageDelete']>[0] | null, wallets: { userId: string; changeset: { coins: number } }[] | null) {
    for (const w of wallets ?? []) {
      const next = (this.wallets.get(w.userId) ?? 0) + w.changeset.coins;
      if (next < 0) throw new Error('not enough coins');
      this.wallets.set(w.userId, next);
    }
    this.storageWrite(writes);
    this.storageDelete(deletes ?? []);
  }

  accountGetId(userId: string) {
    return { wallet: { coins: this.wallets.get(userId) ?? 0 }, customId: 'dev:' + (this.names.get(userId) ?? '') };
  }

  accountExportId(userId: string) {
    return JSON.stringify({ account: { user: { id: userId, username: this.names.get(userId) } }, wallet: this.wallets.get(userId) ?? 0 });
  }

  accountDeleteId(userId: string) {
    this.names.delete(userId);
    this.wallets.delete(userId);
    this.scores.delete(userId);
    this.edges.delete(userId);
    for (const friends of this.edges.values()) friends.delete(userId);
    for (const key of this.objects.keys()) if (key.split('/')[1] === userId) this.objects.delete(key);
  }

  usersGetId(ids: string[]) {
    return ids.flatMap((userId) => (this.names.has(userId) ? [{ userId, username: this.names.get(userId) ?? '' }] : []));
  }

  usersBanId(ids: string[]) {
    for (const id of ids) this.banned.add(id);
  }

  usersUnbanId(ids: string[]) {
    for (const id of ids) this.banned.delete(id);
  }

  usersGetUsername(names: string[]) {
    return [...this.names].filter(([, n]) => names.includes(n)).map(([userId, username]) => ({ userId, username }));
  }

  friendsList(userId: string, _limit: number, state?: number) {
    const friends: Edge[] = [...(this.edges.get(userId) ?? [])]
      .filter(([, s]) => state === undefined || s === state)
      .map(([id, s]) => ({ user: { userId: id, username: this.names.get(id) ?? '' }, state: s }));
    return { friends };
  }

  private edge(from: string, to: string, state?: number) {
    const mine = this.edges.get(from) ?? new Map<string, number>();
    if (state === undefined) mine.delete(to); else mine.set(to, state);
    this.edges.set(from, mine);
  }

  friendsAdd(userId: string, _username: string, _ids: string[], usernames: string[]) {
    for (const { userId: other } of this.usersGetUsername(usernames)) {
      const asked = this.edges.get(userId)?.get(other) === 2;
      this.edge(userId, other, asked ? 0 : 1);
      this.edge(other, userId, asked ? 0 : 2);
    }
  }

  friendsBlock(userId: string, _username: string, ids: string[]) {
    for (const other of ids) {
      this.edge(userId, other, 3);
      this.edge(other, userId);
    }
  }

  friendsDelete(userId: string, _username: string, ids: string[]) {
    for (const other of ids) {
      this.edge(userId, other);
      this.edge(other, userId);
    }
  }

  leaderboardRecordWrite(_board: string, userId: string, _username: string, points: number) {
    this.scores.set(userId, (this.scores.get(userId) ?? 0) + points);
  }

  leaderboardRecordDelete(_board: string, userId: string) {
    this.scores.delete(userId);
  }

  leaderboardRecordsList(_board: string, owners: string[] = [], limit = 10) {
    const all = [...this.scores].map(([id, score]) => ({ ownerId: id, username: this.names.get(id) ?? '', score })).sort((a, b) => b.score - a.score);
    return { records: all.slice(0, limit), ownerRecords: all.filter((r) => owners.includes(r.ownerId)) };
  }
}
