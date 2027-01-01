import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { lanAddress } from '../../../scripts/lan.mjs';

const card = (address, internal = false, family = 'IPv4') => ({ address, internal, family });

describe('the address other devices use to reach this computer', () => {
  it('prefers a home router address over a virtual one, and skips loopback and IPv6', () => {
    const all = { lo: [card('127.0.0.1', true)], docker: [card('172.17.0.1')], wifi: [card('fe80::1', false, 'IPv6'), card('192.168.1.20')] };
    assert.equal(lanAddress(all), '192.168.1.20');
    assert.equal(lanAddress({ a: [card('192.0.2.2')] }), '192.0.2.2');
    assert.equal(lanAddress({ lo: [card('127.0.0.1', true)] }), undefined);
  });
});
