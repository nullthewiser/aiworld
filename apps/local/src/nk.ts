// The parts of the game server's storage and social interface the rules use, for one computer.
// Held in memory; snapshot() and restore() let it be saved to disk.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';

export interface Stored { value: Record<string, unknown>; version: string }
interface Edge { user: { userId: string; username: string }; state: number }
interface Key { collection: string; key: string; userId?: string }
interface Write extends Key { value: object; version?: string }
interface Wallet { userId: string; changeset: { coins: number } }

export interface Response { code: number; body: string }
export type Http = (url: string, method: string, headers: Record<string, string>, body: string, timeoutMs: number) => Response;

export interface Snapshot {
  objects: [string, Stored][]; wallets: [string, number][]; names: [string, string][]; ids: [string, string][];
  scores: [string, number][]; edges: [string, [string, number][]][]; banned: string[];
}

const id = (r: Key) => `${r.collection}/${r.userId ?? ''}/${r.key}`;

export class LocalNakama {
  objects = new Map<string, Stored>();
  wallets = new Map<string, number>();
  names = new Map<string, string>();
  /** Account id to the name it signed in with. */
  ids = new Map<string, string>();
  scores = new Map<string, number>();
  banned = new Set<string>();
  private edges = new Map<string, Map<string, number>>();
  private http: Http;

  constructor(http: Http) {
    this.http = http;
  }

  snapshot(): Snapshot {
    return { objects: [...this.objects], wallets: [...this.wallets], names: [...this.names], ids: [...this.ids], scores: [...this.scores],
      edges: [...this.edges].map(([from, to]) => [from, [...to]]), banned: [...this.banned] };
  }

  restore(saved: Snapshot): void {
    this.objects = new Map(saved.objects);
    this.wallets = new Map(saved.wallets);
    this.names = new Map(saved.names);
    this.ids = new Map(saved.ids);
    this.scores = new Map(saved.scores);
    this.edges = new Map(saved.edges.map(([from, to]) => [from, new Map(to)]));
    this.banned = new Set(saved.banned);
  }

  /** Runs `work` with an answer that has already arrived, for the one request it makes. */
  answering<T>(answer: Response, work: () => T): T {
    const own = this.http;
    this.http = () => answer;
    try {
      return work();
    } finally {
      this.http = own;
    }
  }

  httpRequest = (url: string, method: string, headers: Record<string, string>, body = '', timeoutMs = 20_000): Response =>
    this.http(url, method, headers, body, timeoutMs);

  uuidv4 = () => randomUUID();
  hmacSha256Hash = (text: string, key: string): ArrayBuffer => new Uint8Array(createHmac('sha256', key).update(text).digest()).buffer;
  sha256Hash = (text: string) => createHash('sha256').update(text).digest('hex');

  aes256Encrypt(text: string, key: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', Buffer.from(key), iv);
    const sealed = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64');
  }

  aes256Decrypt(text: string, key: string): string {
    const all = Buffer.from(text, 'base64');
    const open = createDecipheriv('aes-256-gcm', Buffer.from(key), all.subarray(0, 12), { authTagLength: 16 });
    open.setAuthTag(all.subarray(12, 28));
    return Buffer.concat([open.update(all.subarray(28)), open.final()]).toString('utf8');
  }

  storageRead(reads: Key[]) {
    return reads.flatMap((r) => {
      const found = this.objects.get(id(r));
      return found ? [{ ...structuredClone(found), userId: r.userId }] : [];
    });
  }

  storageWrite(writes: Write[]): void {
    // All or nothing, like the real server: check every version before changing anything.
    for (const w of writes) {
      const current = this.objects.get(id(w))?.version;
      if (w.version && w.version !== (current ?? '*')) throw new Error('changed by someone else; try again');
    }
    for (const w of writes) this.objects.set(id(w), { value: structuredClone(w.value) as Record<string, unknown>, version: randomUUID() });
  }

  storageDelete(keys: Key[]): void {
    for (const k of keys) this.objects.delete(id(k));
  }

  storageList(userId: string, collection: string) {
    const prefix = id({ collection, userId, key: '' });
    return { objects: [...this.objects].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => ({ key: k.slice(prefix.length), value: structuredClone(v.value) })) };
  }

  walletUpdate(userId: string, changeset: { coins: number }): void {
    const next = (this.wallets.get(userId) ?? 0) + changeset.coins;
    if (next < 0) throw new Error('not enough coins');
    this.wallets.set(userId, next);
  }

  multiUpdate(_accounts: unknown, writes: Write[], deletes: Key[] | null, wallets: Wallet[] | null): void {
    for (const w of wallets ?? [])
      if ((this.wallets.get(w.userId) ?? 0) + w.changeset.coins < 0) throw new Error('not enough coins');
    this.storageWrite(writes);
    this.storageDelete(deletes ?? []);
    for (const w of wallets ?? []) this.walletUpdate(w.userId, w.changeset);
  }

  accountGetId(userId: string) {
    return { wallet: { coins: this.wallets.get(userId) ?? 0 }, customId: this.ids.get(userId) ?? '' };
  }

  accountExportId(userId: string): string {
    return JSON.stringify({ account: { user: { id: userId, username: this.names.get(userId) } }, wallet: this.wallets.get(userId) ?? 0 });
  }

  accountDeleteId(userId: string): void {
    for (const map of [this.names, this.ids, this.wallets, this.scores, this.edges]) map.delete(userId);
    for (const friends of this.edges.values()) friends.delete(userId);
    for (const key of this.objects.keys()) if (key.split('/')[1] === userId) this.objects.delete(key);
  }

  usersGetId(ids: string[]) {
    return ids.flatMap((userId) => (this.names.has(userId) ? [{ userId, username: String(this.names.get(userId)) }] : []));
  }

  usersGetUsername(names: string[]) {
    return [...this.names].filter(([, n]) => names.includes(n)).map(([userId, username]) => ({ userId, username }));
  }

  usersBanId(ids: string[]): void {
    for (const each of ids) this.banned.add(each);
  }

  usersUnbanId(ids: string[]): void {
    for (const each of ids) this.banned.delete(each);
  }

  friendsList(userId: string, _limit: number, state?: number) {
    const friends: Edge[] = [...(this.edges.get(userId) ?? [])]
      .filter(([, s]) => state === undefined || s === state)
      .map(([other, s]) => ({ user: { userId: other, username: this.names.get(other) ?? '' }, state: s }));
    return { friends };
  }

  private edge(from: string, to: string, state?: number): void {
    const mine = this.edges.get(from) ?? new Map<string, number>();
    if (state === undefined) mine.delete(to); else mine.set(to, state);
    this.edges.set(from, mine);
  }

  friendsAdd(userId: string, _username: string, _ids: string[], usernames: string[]): void {
    for (const { userId: other } of this.usersGetUsername(usernames)) {
      const asked = this.edges.get(userId)?.get(other) === 2;
      this.edge(userId, other, asked ? 0 : 1);
      this.edge(other, userId, asked ? 0 : 2);
    }
  }

  friendsBlock(userId: string, _username: string, ids: string[]): void {
    for (const other of ids) {
      this.edge(userId, other, 3);
      this.edge(other, userId);
    }
  }

  friendsDelete(userId: string, _username: string, ids: string[]): void {
    for (const other of ids) {
      this.edge(userId, other);
      this.edge(other, userId);
    }
  }

  leaderboardCreate(): void {
    // One board, which needs no setting up here.
  }

  leaderboardRecordWrite(_board: string, userId: string, _username: string, points: number): void {
    this.scores.set(userId, (this.scores.get(userId) ?? 0) + points);
  }

  leaderboardRecordDelete(_board: string, userId: string): void {
    this.scores.delete(userId);
  }

  leaderboardRecordsList(_board: string, owners: string[] = [], limit = 10) {
    const all = [...this.scores].map(([ownerId, score]) => ({ ownerId, username: this.names.get(ownerId) ?? '', score })).sort((a, b) => b.score - a.score);
    return { records: all.slice(0, limit), ownerRecords: all.filter((r) => owners.includes(r.ownerId)) };
  }
}
