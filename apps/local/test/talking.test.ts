// Talking waits for the model without holding up the rest of the game.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGame } from '../src/game.ts';
import { send } from '../src/http.ts';
import { LocalNakama, type Response } from '../src/nk.ts';
import { startLocal } from '../src/start.ts';

const reply = (content: string) => ({ code: 200, body: JSON.stringify({ choices: [{ message: { content } }] }) });

describe('the request to a model', () => {
  it('returns what came back, and 503 when nothing answers or it takes too long', async () => {
    const server = createServer((req, res) => {
      if (req.url === '/slow') return;
      res.statusCode = 201;
      res.end(req.method);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const at = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    assert.deepEqual(await send(at, 'post', {}, '{}', 2000), { code: 201, body: 'POST' });
    assert.deepEqual(await send(at, 'get', {}, '', 2000), { code: 201, body: 'GET' });
    assert.equal((await send(at + '/slow', 'get', {}, '', 20)).code, 503);
    server.closeAllConnections();
    server.close();
    assert.equal((await send(at, 'get', {}, '', 2000)).code, 503);
  });
});

describe('talking while the model writes', () => {
  function playing() {
    const game = createGame(new LocalNakama(() => ({ code: 503, body: '' })), { AI_URL: 'http://m/v1', AI_MODEL: 'm', AI_DAILY_TOKENS: '0' });
    game.call('pet_create', { name: 'Willow' });
    const pet = () => (JSON.parse(game.call('me', {})) as { pets: { id: string }[] }).pets[0] as { id: string };
    return { game, petId: pet().id, view: () => game.call('pet_get', { petId: pet().id }) };
  }

  it('changes nothing and answers other calls until the reply is here, then asks only once', async () => {
    const { game, petId, view } = playing();
    const before = view();
    const questions: string[] = [];
    let arrive: (answer: ReturnType<typeof reply>) => void = () => undefined;
    const talking = game.ask('pet_talk', { petId, message: 'a secret word' }, (url, _method, _headers, body) => {
      questions.push(url, body);
      return new Promise((done) => { arrive = done; });
    });
    assert.equal(view(), before);
    arrive(reply('Hello at last!'));
    assert.equal((JSON.parse(await talking) as { reply: string }).reply, 'Hello at last!');
    assert.equal(questions[0], 'http://m/v1/chat/completions');
    assert.equal(questions.length, 2);
    assert.match(String(questions[1]), /a secret word/);
  });
  it('asks nothing when the rules refuse, or already have the answer', async () => {
    const { game, petId } = playing();
    let sent = 0;
    const send = () => { sent++; return reply('Hi.'); };
    await assert.rejects(game.ask('pet_talk', { petId, message: '' }, send), /say something/);
    assert.equal(sent, 0);
    await game.ask('pet_talk', { petId, message: 'hi' }, send);
    assert.equal((JSON.parse(await game.ask('pet_talk', { petId, message: 'hi' }, send)) as { cached: boolean }).cached, true);
    assert.equal(sent, 1);
  });
  it('says in plain words when nothing answers', async () => {
    const { game, petId } = playing();
    await assert.rejects(game.ask('pet_talk', { petId, message: 'hi' }, () => ({ code: 503, body: '' })), /is it running/);
  });
});

describe('the app while a character is replying', () => {
  it('still answers the screens, and then delivers the reply', async () => {
    let arrive: ((answer: Response) => void) | undefined;
    let asked: () => void = () => undefined;
    const question = new Promise<void>((done) => { asked = done; });
    const folder = () => mkdtempSync(join(tmpdir(), 'talking-'));
    const running = await startLocal({ data: folder(), web: folder(), env: { AIWORLD_AI_URL: 'http://127.0.0.1:1/v1', AIWORLD_AI_MODEL: 'm' }, port: 0,
      fetch: () => Promise.reject(new Error('no server')),
      // The character also thinks on its own; only the talking goes through here.
      send: () => new Promise<Response>((done) => { arrive = done; asked(); }) });
    const post = (name: string, input: object) => fetch(running.url + 'bff/rpc/' + name, { method: 'POST',
      headers: { cookie: `aiworld_local=${running.token}`, 'X-CSRF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    const pet = (await (await post('pet_create', { name: 'Willow' })).json()) as { id: string };
    const talking = post('pet_talk', { petId: pet.id, message: 'hi' });
    await question;
    assert.equal((await post('me', {})).status, 200);
    arrive?.(reply('Here I am.'));
    assert.equal(((await (await talking).json()) as { reply: string }).reply, 'Here I am.');
    await running.stop();
  });
});
