// Playing with a controller, which is all an Xbox or a television has: shoulder buttons change screen, the
// direction pad moves between controls, A presses the chosen one and B goes back.
import { useGamepad } from '@vueuse/core';
import { tabbable } from 'tabbable';
import { watch } from 'vue';

export type Command = 'previousScreen' | 'nextScreen' | 'previous' | 'next' | 'press' | 'back';

// The standard layout every browser reports: https://w3c.github.io/gamepad/#remapping
const BUTTONS: Record<number, Command> = {
  0: 'press', 1: 'back', 4: 'previousScreen', 5: 'nextScreen', 12: 'previous', 13: 'next', 14: 'previous', 15: 'next',
};

type Pad = Pick<Gamepad, 'buttons'> | null | undefined;

/** What was newly pressed since the buttons in `held`, and what is held now. Holding a button counts once. */
export function presses(held: ReadonlySet<number>, pads: readonly Pad[]): { held: Set<number>; commands: Command[] } {
  const down = Object.entries(BUTTONS).map(([index, command]) => [Number(index), command] as const)
    .filter(([index]) => pads.some((pad) => pad?.buttons[index]?.pressed));
  return { held: new Set(down.map(([index]) => index)), commands: down.filter(([index]) => !held.has(index)).map(([, command]) => command) };
}

// Where the keyboard would be, looking inside the controls that keep it to themselves.
function focused(page: Document): Element | null {
  let at = page.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
}

/** Moves focus to the control before or after the chosen one, staying inside a dialog while one is open. */
export function moveFocus(page: Document, by: 1 | -1): void {
  const dialog = [...page.querySelectorAll('ion-alert, ion-popover, ion-action-sheet')].at(-1);
  // Ionic keeps the part that takes focus in a shadow root.
  const controls = tabbable(dialog ?? page.body, { getShadowRoot: true });
  const at = controls.indexOf(focused(page) as HTMLElement);
  // With nothing chosen, forwards starts at the first control and backwards at the last.
  const from = at < 0 && by < 0 ? 0 : at;
  const to = (from + by + controls.length) % controls.length;
  controls[to]?.focus();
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

/** Acts on any connected controller. */
export function useController<T>(screens: Screens<T>, back: () => void): void {
  let held = new Set<number>();
  const { gamepads } = useGamepad();
  watch(gamepads, (pads) => {
    const read = presses(held, pads);
    held = read.held;
    for (const command of read.commands) run(command, screens, document, back);
  }, { deep: true });
}
