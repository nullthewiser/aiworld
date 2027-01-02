import assert from 'node:assert/strict';
import { Webhook } from 'standardwebhooks';
import { buildApp } from '../src/app.ts';

describe('signed requests', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  before(async () => { app = await buildApp({ luanti: 'shared-secret' }, 'a'); });
  after(() => app.close());

  const send = (secret: string, body: string, sent = body) => {
    const at = new Date();
    return app.inject({ method: 'POST', url: '/v1/worlds/luanti/events', payload: sent, headers: {
      'content-type': 'application/json', 'webhook-id': 'm1', 'webhook-timestamp': String(Math.floor(at.getTime() / 1000)),
      'webhook-signature': new Webhook(secret, { format: 'raw' }).sign('m1', at, body),
    } });
  };
  const body = JSON.stringify({ type: 'joined', player: 'ann' });

  it('are accepted from the world that holds the secret', async () => {
    assert.equal((await send('shared-secret', body)).statusCode, 204);
  });
  it('are refused with another secret, or a changed body', async () => {
    assert.equal((await send('wrong-secret', body)).statusCode, 401);
    assert.equal((await send('shared-secret', body, body.replace('ann', 'eve'))).statusCode, 401);
  });
});

describe('a body that is not JSON', () => {
  it('is refused as a bad request', async () => {
    const app = await buildApp({ luanti: 'w' }, 'a');
    const reply = await app.inject({ method: 'POST', url: '/v1/worlds/luanti/events', headers: { authorization: 'Bearer w', 'content-type': 'application/json' }, payload: '{' });
    assert.equal(reply.statusCode, 400);
    await app.close();
  });
});
