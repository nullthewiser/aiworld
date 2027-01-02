import './dom.ts';
import assert from 'node:assert/strict';
import { Event as PageEvent } from 'happy-dom';
import { afterEach, describe, it } from 'mocha';
import { effectScope } from 'vue';
import { moveFocus, presses, run, useController, type Command, type Screens } from '../src/gamepad.ts';

const pad = (...down: number[]) => ({ buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }) as unknown as Gamepad;

// happy-dom does not lay anything out, so say which elements take up room.
function draw(html: string) {
  document.body.innerHTML = html;
  for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
    el.getClientRects = () => (el.hasAttribute('data-hidden') ? [] : [{}]) as unknown as DOMRectList;
  }
}
const chosen = () => document.activeElement?.id;

function screens(current: string) {
  const shown: string[] = [];
  const s: Screens<string> = { list: () => ['world', 'pets', 'settings'], current: () => current, show: (name) => shown.push(name) };
  return { s, shown };
}

const nothing = () => undefined;

describe('controller buttons and focus', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('counts a press once however long it is held, from any controller', () => {
    const first = presses(new Set(), [null, pad(0), pad(5)]);
    assert.deepEqual(first.commands, ['press', 'nextScreen']);
    assert.deepEqual(presses(first.held, [pad(0, 5)]).commands, []);
    const released = presses(first.held, [pad()]);
    assert.deepEqual(presses(released.held, [pad(0)]).commands, ['press']);
    assert.deepEqual(presses(new Set(), [pad(1, 4, 12, 13, 14, 15)]).commands, ['back', 'previousScreen', 'previous', 'next', 'previous', 'next']);
  });

  it('steps through the controls that can be seen and used, and wraps round', () => {
    draw('<button id="a">a</button><button id="off" disabled>x</button><button id="gone" data-hidden>x</button>'
      + '<ion-toggle id="b" tabindex="0"><input id="inner"></ion-toggle><a id="c" href="#">c</a>');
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
    draw('<ion-segment-button id="tab"></ion-segment-button>');
    const host = document.body.querySelector('ion-segment-button') as HTMLElement;
    const inner = host.attachShadow({ mode: 'open' });
    inner.innerHTML = '<button>tab</button>';
    moveFocus(document, 1);
    assert.equal(chosen(), 'tab');
    assert.equal(inner.activeElement, inner.querySelector('button'));
  });

  it('stays inside an open dialog, and does nothing when there is nothing to choose', () => {
    draw('<button id="behind">x</button><ion-alert><button id="yes">y</button><button id="no">n</button></ion-alert>');
    moveFocus(document, 1);
    moveFocus(document, 1);
    moveFocus(document, 1);
    assert.equal(chosen(), 'yes');
    draw('<p>nothing</p>');
    moveFocus(document, 1);
    assert.equal(document.activeElement, document.body);
  });

});

describe('controller commands', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('presses the chosen control, goes back and changes screen', () => {
    draw('<button id="a">a</button>');
    let clicks = 0;
    let backs = 0;
    document.body.querySelector('button')?.addEventListener('click', () => { clicks++; });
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

  it('reads a controller once one connects, and stops when it goes', () => {
    const frames: FrameRequestCallback[] = [];
    const original = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (frame) => frames.push(frame);
    let connected: (Gamepad | null)[] = [pad(5)];
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => connected });
    const at = screens('world');
    const scope = effectScope();
    try {
      scope.run(() => { useController(at.s, nothing); });
      assert.equal(frames.length, 0, 'nothing is read before a controller connects');
      window.dispatchEvent(new PageEvent('gamepadconnected') as unknown as Event);
      let now = 0;
      const frame = () => { frames.shift()?.(now += 20); };
      frame();
      frame();
      assert.deepEqual(at.shown, ['pets']);
      connected = [null];
      frame();
      frame();
      assert.equal(frames.length, 0, 'no more reading once it is unplugged');
    } finally {
      scope.stop();
      window.requestAnimationFrame = original;
    }
  });
});
