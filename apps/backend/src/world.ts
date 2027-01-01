// Shows a character, and what they say, in a block world through the world bridge. Only when the server has a bridge
// and the character's guardians turned it on. A world that is down never stops the game.
import * as game from '../../../packages/domain/src/index.ts';
import type { Call } from './store.ts';

const SAID = 200;

export function announce(call: Call, pet: game.Pet, said?: string): void {
  const { BRIDGE_URL: url, BRIDGE_TOKEN: token, BRIDGE_WORLD: world = 'luanti' } = call.env;
  const doing = pet.activity;
  if (!url || !token || !pet.settings.blockWorld) return;
  const near = (game.mind.actions as Record<string, { at?: string }>)[doing ?? '']?.at;
  const send = (command: object) => {
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
    call.nk.httpRequest(`${url}/v1/worlds/${world}/commands`, 'post', headers, JSON.stringify(command), 2000);
  };
  try {
    // Shown first, so the world knows whose words follow.
    send({ type: 'show', characterId: pet.id, name: pet.name, near: near ?? 'grove' });
    if (said) send({ type: 'say', characterId: pet.id, text: said.slice(0, SAID) });
  } catch {
    // The block world is a window on the game, not part of it.
  }
}
