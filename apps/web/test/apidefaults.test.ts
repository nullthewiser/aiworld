// The api as the app starts it: the network and storage are the browser's own.
import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';

describe('the api the app starts with', () => {
  it('asks over the browser’s network, and keeps this device’s name in its storage', async () => {
    const before = [Object.getOwnPropertyDescriptor(globalThis, 'fetch'), Object.getOwnPropertyDescriptor(globalThis, 'localStorage')] as const;
    const kept = new Map<string, string>();
    const asked: string[] = [];
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } } });
    // No gateway answers, so the app signs in to the game server itself.
    Object.defineProperty(globalThis, 'fetch', { configurable: true, writable: true, value: (url: string) => { asked.push(url); return Promise.resolve(new Response('', { status: 404 })); } });
    try {
      const fresh = '../src/api.ts?defaults';
      const { call } = await import(fresh) as typeof import('../src/api.ts');
      await call('me', {}).catch(() => undefined);
      assert.ok(kept.get('device'));
      assert.ok(asked.length > 0);
    } finally {
      if (before[0]) Object.defineProperty(globalThis, 'fetch', before[0]);
      if (before[1]) Object.defineProperty(globalThis, 'localStorage', before[1]);
    }
  });
});
