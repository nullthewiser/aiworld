// A character draws a picture and keeps it, private until its person shares it. The key must have been given the
// "draw" permission, and the server refuses it otherwise. The server checks the picture like any other.
import { picture, pictureIn } from '../../domain/src/index.ts';

export interface Easel {
  rpc: <T>(name: string, input: object) => Promise<T>;
  think: (prompt: string) => Promise<{ text: string } | null>;
  name: string;
  /** What to draw, in a few words. */
  of?: string;
}

const names: Record<string, string> = { w: 'white', k: 'black', r: 'red', o: 'orange', y: 'yellow', g: 'green', b: 'blue', p: 'purple', n: 'brown', s: 'grey' };

const legend = Object.entries(names).map(([letter, name]) => `${letter} ${name}`).join(', ');
const ask = (of: string) =>
  `Draw ${of} as a picture ${picture.side} squares wide and ${picture.side} tall. Reply with ${picture.side} lines of ` +
  `${picture.side} letters and nothing else. The letters: ${legend}.`;

export async function drawOnce({ rpc, think, name, of = 'something you like' }: Easel): Promise<string> {
  const art = pictureIn((await think(ask(of)))?.text ?? '');
  if (!art) return 'no picture';
  await rpc('commons_do', { collection: 'pictures', move: 'add', fields: { name: `${name}: ${of}`.slice(0, 60), art, share: 'private' } });
  return `drew: ${of}`;
}
