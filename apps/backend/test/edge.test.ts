import { describe, it, beforeEach } from 'mocha';
import assert from 'node:assert/strict';
import * as edge from '../src/edge.ts';
import { FakeServer } from './fake.ts';

let server: FakeServer, admin: string, player: string, sent: string[], level: string, code: number;

beforeEach(() => {
  server = new FakeServer();
  admin = server.player('root');
  server.admins.push('dev:root');
  player = server.player('ann');
  sent = [];
  level = 'medium';
  code = 200;
});

const env = { CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ZONE_ID: 'z' };
function call(who: string, settings: Record<string, string> = env) {
  const made = { ...server.call(who) };
  made.env = settings;
  made.nk.httpRequest = ((url: string, method: string, _headers: object, body: string) => {
    sent.push(`${method} ${url.split('/zones/z')[1] ?? ''}`);
    if (method === 'patch') level = (JSON.parse(body) as { value: string }).value;
    return { code, body: JSON.stringify({ success: true, result: { value: level } }) };
  }) as unknown as typeof made.nk.httpRequest;
  return made;
}

describe('Cloudflare controls', () => {
  it('are for admins only', () => {
    assert.throws(() => { edge.status(call(player)); }, { message: 'your role does not allow this' });
    assert.throws(() => { edge.change(call(player), { purge: true }); }, { message: 'your role does not allow this' });
    assert.deepEqual(sent, []);
  });
  it('say when nothing is connected, and then change nothing', () => {
    assert.deepEqual(edge.status(call(admin, {})), { connected: false });
    assert.throws(() => { edge.change(call(admin, {}), { purge: true }); }, { message: 'Cloudflare is not connected' });
  });
  it('turn under attack mode on and off and clear the cache', () => {
    assert.equal(edge.change(call(admin), { underAttack: true }).securityLevel, 'under_attack');
    assert.equal(edge.change(call(admin), { underAttack: false, purge: true }).securityLevel, 'medium');
    assert.ok(sent.includes('post /purge_cache'));
  });
  it('report a refusal without repeating the token', () => {
    code = 403;
    assert.throws(() => { edge.status(call(admin)); }, { message: 'Cloudflare refused the request (403)' });
  });
});
