// Playing with a controller, which is all an Xbox or a television has: shoulder buttons change screen, the
// direction pad moves between controls, A presses the chosen one and B goes back.
import { useEventListener, useRafFn } from '@vueuse/core';

export type Command = 'previousScreen' | 'nextScreen' | 'previous' | 'next' | 'press' | 'back';

// The standard layout every browser reports: https://w3c.github.io/gamepad/#remapping
const BUTTONS: Record<number, Command> = {
  0: 'press', 1: 'back', 4: 'previousScreen', 5: 'nextScreen', 12: 'previous', 13: 'next', 14: 'previous', 15: 'next',
};

const CONTROLS = 'a[href], button, input, textarea, ion-button, ion-segment-button, ion-select, ion-toggle, ion-checkbox, [tabindex="0"]';

/** What was newly pressed since the buttons in `held`, and what is held now. Holding a button counts once. */
export function presses(held: ReadonlySet<number>, pads: readonly (Gamepad | null)[]): { held: Set<number>; commands: Command[] } {
  const down = Object.entries(BUTTONS).map(([index, command]) => [Number(index), command] as const)
    .filter(([index]) => pads.some((pad) => pad?.buttons[index]?.pressed));
  return { held: new Set(down.map(([index]) => index)), commands: down.filter(([index]) => !held.has(index)).map(([, command]) => command) };
}

/** Moves focus to the control before or after the chosen one, staying inside a dialog while one is open. */
export function moveFocus(page: Document, by: 1 | -1): void {
  const dialog = [...page.querySelectorAll('ion-alert, ion-popover, ion-action-sheet')].at(-1);
  const controls = [...(dialog ?? page).querySelectorAll<HTMLElement>(CONTROLS)].filter(
    // Hidden ones, and the ones inside another control, are not somewhere to stop.
    (el) => el.getClientRects().length > 0 && !el.hasAttribute('disabled') && !el.parentElement?.closest(CONTROLS));
  const at = controls.findIndex((el) => el === page.activeElement || el.contains(page.activeElement));
  const to = at < 0 ? (by > 0 ? 0 : controls.length - 1) : (at + by + controls.length) % controls.length;
  const chosen = controls[to];
  // Some Ionic controls keep the part that takes focus inside themselves.
  (chosen?.shadowRoot?.querySelector<HTMLElement>('button, input') ?? chosen)?.focus();
}

export interface Screens<T> {
  list: () => readonly T[];
  current: () => T | undefined;
  show: (screen: T) => void;
}

export function run<T>(command: Command, screens: Screens<T>, page: Document, back: () => void): void {
  if (command === 'back') back();
  else if (command === 'press') (page.activeElement as HTMLElement | null)?.click();
  else if (command === 'previous' || command === 'next') moveFocus(page, command === 'next' ? 1 : -1);
  else {
    const list = screens.list();
    const at = list.findIndex((screen) => screen === screens.current());
    const to = list[(at + (command === 'nextScreen' ? 1 : -1) + list.length) % list.length];
    if (to !== undefined) screens.show(to);
  }
}

/** Reads any connected controller each frame, and only while one is connected. */
export function useController<T>(screens: Screens<T>, back: () => void): void {
  let held = new Set<number>();
  const pads = () => navigator.getGamepads();
  const loop = useRafFn(() => {
    const read = presses(held, pads());
    held = read.held;
    for (const command of read.commands) run(command, screens, document, back);
    if (!pads().some(Boolean)) loop.pause();
  }, { immediate: false });
  useEventListener('gamepadconnected', () => { loop.resume(); });
}
