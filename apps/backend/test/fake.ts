// An in-memory stand-in for Nakama: the one the desktop app plays on, plus what tests need to steer and inspect.
import { randomUUID } from 'node:crypto';
import { LocalNakama } from '../../local/src/nk.ts';
import * as pets from '../src/pets.ts';
import * as social from '../src/social.ts';
import type { Call } from '../src/store.ts';

export class FakeServer extends LocalNakama {
  readonly admins: string[] = [];
  readonly env: Record<string, string> = {};
  /** What the pretend model provider was asked, and what it answers. */
  readonly asked: { url: string; headers: Record<string, string>; body: string }[] = [];
  answer: { code: number; body: string } = { code: 200, body: JSON.stringify({ choices: [{ message: { content: ' Hello! ' } }], usage: { prompt_tokens: 100, completion_tokens: 20 } }) };

  constructor() {
    super((url, _method, headers, body) => {
      this.asked.push({ url, headers, body });
      return this.answer;
    });
  }

  player(username: string): string {
    const id = randomUUID();
    this.names.set(id, username);
    this.ids.set(id, 'dev:' + username);
    this.wallets.set(id, 50);
    return id;
  }

  call(userId: string, now = Date.UTC(2027, 0, 1), programmatic = false): Call {
    return { nk: this as unknown as nkruntime.Nakama, userId, username: this.names.get(userId) ?? '', now, programmatic, scopes: programmatic ? ['look', 'care'] : [], admins: this.admins, env: this.env };
  }
}

/** ann and bo ask each other, so they are friends. */
export function befriend(server: FakeServer, ann: string, bo: string): void {
  social.addFriend(server.call(ann), { username: 'bo' });
  social.addFriend(server.call(bo), { username: 'ann' });
}

/** Two players, the first with a character called Birch. */
export function household() {
  const server = new FakeServer();
  const ann = server.player('ann');
  const bo = server.player('bo');
  return { server, ann, bo, id: pets.create(server.call(ann), { name: 'Birch' }).id };
}
