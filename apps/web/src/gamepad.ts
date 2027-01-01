// The shoulder buttons of a controller move between screens, which is what an Xbox or a TV needs first.
import { useGamepad } from '@vueuse/core';
import { watch, type Ref } from 'vue';

const LEFT = 4, RIGHT = 5;

export function useShoulderButtons<T>(screens: Readonly<Ref<T[]>>, page: Ref<T | undefined>): void {
  const { gamepads } = useGamepad();
  const held = (button: number) => gamepads.value.some((pad) => pad.buttons[button]?.pressed);
  const move = (by: number) => {
    const list = screens.value;
    const next = list[(list.findIndex((s) => s === page.value) + by + list.length) % list.length];
    if (next !== undefined) page.value = next;
  };
  watch(() => held(LEFT), (down) => { if (down) move(-1); });
  watch(() => held(RIGHT), (down) => { if (down) move(1); });
}
