// A player's own chat webhook. The address is a secret, so it is kept sealed, like an AI key.
import * as game from '../../../packages/domain/src/index.ts';
import { secretKey } from './provider.ts';
import { record } from './staff.ts';
import type { Call } from './store.ts';

interface Kept { chat: game.Chat; sealed: string }

export function connect(call: Call, req: Partial<game.Rpc['chat_connect']['in']>): game.Rpc['chat_connect']['out'] {
  const secret = secretKey(call);
  if (!secret) throw Error('connecting chats is not set up on this server');
  if (!req.url) {
    call.nk.storageDelete([{ collection: 'connect', key: 'chat', userId: call.userId }]);
    return {};
  }
  const { chat, url } = game.chatAddress(req.url);
  call.nk.storageWrite([record('connect', 'chat', { chat, sealed: call.nk.aes256Encrypt(url, secret) }, call.userId)]);
  return { chat };
}

/** Posts what has just happened. A chat that is down never stops the game. */
export function tell(call: Call, pet: game.Pet): void {
  const secret = secretKey(call);
  const news = (pet.diary ?? []).filter((h) => h.at === call.now);
  if (!secret || !news.length) return;
  const kept = call.nk.storageRead([{ collection: 'connect', key: 'chat', userId: call.userId }])[0]?.value as Kept | undefined;
  if (!kept) return;
  try {
    // Opened and checked again, so only an accepted address is ever called.
    const { url } = game.chatAddress(call.nk.aes256Decrypt(kept.sealed, secret));
    for (const h of news) call.nk.httpRequest(url, 'post', { 'Content-Type': 'application/json' }, JSON.stringify(game.chatMessage(kept.chat, pet.name, h)), 2000);
  } catch {
    // Nothing to do: the news is still in the diary.
  }
}
