// What the device around the town offers: a controller, a voice, a headset, a wish for less movement.
import './dom.ts';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'mocha';
import { Event as PageEvent } from 'happy-dom';
import * as THREE from 'three';
import { effectScope, nextTick, ref } from 'vue';
import { useController } from '../src/gamepad.ts';
import { sparkle } from '../src/sparkle.ts';
import { useAloud } from '../src/speech.ts';

const globals = globalThis as unknown as Record<string, unknown>;
const restore: (() => void)[] = [];
const replace = (on: object, name: string, value: unknown) => {
  const before = Object.getOwnPropertyDescriptor(on, name);
  Object.defineProperty(on, name, { configurable: true, writable: true, value });
  restore.push(() => { if (before) Object.defineProperty(on, name, before); else Reflect.deleteProperty(on, name); });
};
afterEach(() => { restore.splice(0).reverse().forEach((undo) => { undo(); }); });

const picture = () => new Promise((resolve) => { requestAnimationFrame(() => { resolve(undefined); }); });

describe('the shoulder buttons of a controller', () => {
  it('step back and forth through the screens, going round at the ends', async () => {
    const buttons = Array.from({ length: 6 }, () => ({ pressed: false }));
    replace(window.navigator, 'getGamepads', () => [{ index: 0, id: 'pad', axes: [], buttons }]);
    const page = ref<string | undefined>('world');
    const scope = effectScope();
    scope.run(() => { useController({ list: () => ['world', 'market', 'library'], current: () => page.value, show: (name) => { page.value = name; } }, () => undefined); });
    // A browser says so the first time a button is pressed.
    window.dispatchEvent(Object.assign(new PageEvent('gamepadconnected'), { gamepad: { index: 0, id: 'pad', axes: [], buttons } }) as unknown as Event);
    const press = async (button: number) => {
      for (const down of [true, false]) {
        const held = buttons[button];
        assert.ok(held);
        held.pressed = down;
        await picture();
        await picture();
        await nextTick();
      }
    };
    await press(5);
    assert.equal(page.value, 'market');
    await press(4);
    await press(4);
    assert.equal(page.value, 'library');
    scope.stop();
  });
});

describe('reading aloud', () => {
  const said: string[] = [];
  const withVoices = (voices: object[]) => {
    replace(globals, 'speechSynthesis', { getVoices: () => voices, speak: (u: { text: string }) => { said.push(u.text); }, cancel: () => undefined });
    replace(window, 'speechSynthesis', globals.speechSynthesis);
    replace(globals, 'SpeechSynthesisUtterance', class { text: string; constructor(text: string) { this.text = text; } });
  };
  it('speaks with an installed voice of the language, and never one that sends text away', async () => {
    withVoices([{ localService: false, lang: 'en-GB' }, { localService: true, lang: 'fr-CA' }]);
    useAloud(() => 'en')('Hello');
    await nextTick();
    assert.deepEqual(said, []);
    useAloud(() => 'fr')('Bonjour', { pitch: 1, rate: 1 });
    await nextTick();
    assert.deepEqual(said, ['Bonjour']);
  });
  it('stays quiet on a device that cannot speak', () => {
    assert.doesNotThrow(() => { useAloud(() => 'en')('Hello'); });
  });
});

describe('the light around someone who used an ability', () => {
  const burst = (uses: number[]) => {
    const on = new THREE.Object3D();
    const light = sparkle(on);
    for (const used of uses) light.seen(used);
    return { on, light };
  };
  it('appears only for a use after the first look, then fades away', () => {
    assert.equal(burst([3]).light.lit(), false);
    const { on, light } = burst([0, 1]);
    assert.equal(on.children.length, 1);
    for (let i = 0; i < 90; i++) light.draw();
    assert.equal(light.lit(), false);
    assert.equal(on.children.length, 0);
    light.draw();
    light.seen(2);
    assert.equal(on.children.length, 1);
    light.dispose();
  });
  it('is not shown to someone who asks for less movement', () => {
    replace(globals, 'matchMedia', () => ({ matches: true }));
    assert.equal(burst([0, 1]).on.children.length, 0);
  });
});
