import './dom.ts';
import assert from 'node:assert/strict';
import { Event as PageEvent } from 'happy-dom';
import { afterEach, describe, it } from 'mocha';
import { effectScope, nextTick } from 'vue';
import { moveFocus, presses, run, useController, type Command, type Screens } from '../src/gamepad.ts';

const pad = (...down: number[]) => ({ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }) as unknown as Gamepad;

type Child = Node | string;
function make(tag: string, attributes: Record<string, string> = {}, ...children: Child[]) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  // happy-dom does not lay anything out, so say which elements take up room.
  element.getClientRects = () => (element.hasAttribute('data-hidden') ? [] : [{}]) as unknown as DOMRectList;
  return element;
}
const draw = (...elements: Node[]) => { document.body.replaceChildren(...elements); };
const chosen = () => document.activeElement?.id;

function screens(current: string) {
  const shown: string[] = [];
  const s: Screens<string> = { list: () => ['world', 'pets', 'settings'], current: () => current, show: (name) => shown.push(name) };
  return { s, shown };
}

const nothing = () => undefined;

describe('controller buttons and focus', () => {
  afterEach(() => { document.body.replaceChildren(); });

  it('counts a press once however long it is held, from any controller', () => {
    const first = presses(new Set(), [null, pad(0), pad(5)]);
    assert.deepEqual(first.commands, ['press', 'nextScreen']);
    assert.deepEqual(presses(first.held, [pad(0, 5)]).commands, []);
    const released = presses(first.held, [pad()]);
    assert.deepEqual(presses(released.held, [pad(0)]).commands, ['press']);
    assert.deepEqual(presses(new Set(), [pad(1, 4, 12, 13, 14, 15)]).commands, ['back', 'previousScreen', 'previous', 'next', 'previous', 'next']);
  });

  it('steps through the controls that can be seen and used, and wraps round', () => {
    draw(make('button', { id: 'a' }, 'a'), make('button', { id: 'off', disabled: '' }, 'x'), make('button', { id: 'gone', 'data-hidden': '' }, 'x'),
      make('ion-toggle', { id: 'b', tabindex: '0' }), make('a', { id: 'c', href: '#' }, 'c'));
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < 4; i++) { moveFocus(document, 1); seen.push(chosen()); }
    assert.deepEqual(seen, ['a', 'b', 'c', 'a']);
    moveFocus(document, -1);
    assert.equal(chosen(), 'c');
    (document.activeElement as HTMLElement).blur();
    moveFocus(document, -1);
    assert.equal(chosen(), 'c');
  });

  it('focuses the part inside a control that keeps it to itself', () => {
    const host = make('ion-segment-button');
    draw(host);
    const inner = host.attachShadow({ mode: 'open' });
    const part = make('button', { id: 'tab' }, 'tab');
    inner.append(part, make('button', { id: 'second' }, 'more'));
    moveFocus(document, 1);
    assert.equal(inner.activeElement, part);
    moveFocus(document, 1);
    assert.equal(inner.activeElement.id, 'second', 'moves on from where focus is inside the control');
  });

  it('stays inside an open dialog, and does nothing when there is nothing to choose', () => {
    draw(make('button', { id: 'behind' }, 'x'), make('ion-alert', {}, make('button', { id: 'yes' }, 'y'), make('button', { id: 'no' }, 'n')));
    moveFocus(document, 1);
    moveFocus(document, 1);
    moveFocus(document, 1);
    assert.equal(chosen(), 'yes');
    draw(make('p', {}, 'nothing'));
    moveFocus(document, 1);
    assert.equal(document.activeElement, document.body);
  });

});

describe('controller commands', () => {
  afterEach(() => { document.body.replaceChildren(); });

  it('presses the chosen control, goes back and changes screen', () => {
    const button = make('button', { id: 'a' }, 'a');
    draw(button);
    let clicks = 0;
    let backs = 0;
    button.addEventListener('click', () => { clicks++; });
    const at = screens('world');
    const does = (command: Command) => { run(command, at.s, document, () => { backs++; }); };
    does('next');
    does('press');
    does('back');
    does('nextScreen');
    does('previousScreen');
    assert.deepEqual([clicks, backs, at.shown], [1, 1, ['pets', 'settings']]);
    does('previous');
    assert.equal(chosen(), 'a');
    const empty: Screens<string> = { list: () => [], current: () => undefined, show: () => assert.fail('nothing to show') };
    run('nextScreen', empty, document, () => assert.fail());
  });

  it('acts on a controller once it connects', async () => {
    const frames: FrameRequestCallback[] = [];
    const original = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (frame) => frames.push(frame);
    let down: number[] = [];
    const device = () => ({ index: 0, axes: [], buttons: pad(...down).buttons });
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [device()] });
    const at = screens('world');
    const scope = effectScope();
    let now = 0;
    const frame = async () => {
      now += 20;
      for (const next of frames.splice(0)) next(now);
      await nextTick();
    };
    try {
      scope.run(() => { useController(at.s, nothing); });
      window.dispatchEvent(Object.assign(new PageEvent('gamepadconnected'), { gamepad: device() }) as unknown as Event);
      await frame();
      down = [5];
      await frame();
      await frame();
      assert.deepEqual(at.shown, ['pets']);
    } finally {
      scope.stop();
      window.requestAnimationFrame = original;
    }
  });
});
