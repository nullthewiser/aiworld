// Text typed by a player is untrusted. It is cleaned once, here, before it is stored, shown or sent to a model.
// This removes what can hide or disguise text. It does not stop prompt injection: limits on what a model can
// do are the control for that.

// Control characters and the marks that reorder or hide text. Tab and new line are kept.
const hidden = /[\p{Cc}\p{Bidi_Control}\u200B\u2060\uFEFF]/u;
const kept = new Set(['\n', '\t']);

export const cleanText = (text: string): string =>
  Array.from(text.normalize('NFC')).filter((c) => kept.has(c) || !hidden.test(c)).join('').trim();
