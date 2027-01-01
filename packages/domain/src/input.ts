// Text typed by a player, or written by a model, is untrusted. It is cleaned here before it is stored, shown or
// sent on. This removes what can hide or disguise text. It does not stop prompt injection: limits on what a model
// can do are the control for that. Character codes, not a pattern: the game server's runtime has no Unicode classes.

// Control characters and the marks that reorder or hide text, as inclusive ranges. Tab and new line are kept.
const hidden: [number, number][] = [[0, 8], [11, 31], [127, 159], [0x61c, 0x61c], [0x200b, 0x200b], [0x200e, 0x200f],
  [0x2028, 0x202e], [0x2060, 0x2060], [0x2066, 0x2069], [0xfeff, 0xfeff]];

const isHidden = (code: number) => hidden.some(([from, to]) => code >= from && code <= to);

export const cleanText = (text: string): string => text.split('').filter((c) => !isHidden(c.charCodeAt(0))).join('').trim();
