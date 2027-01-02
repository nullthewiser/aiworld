import assert from 'node:assert/strict';
import * as game from '../src/index.ts';

const hook = 'https://discord.com/api/webhooks/123456/abcdefgh';

describe('chat connectors', () => {
  it('accept only the services’ own addresses', () => {
    assert.equal(game.chatAddress(hook).chat, 'discord');
    assert.equal(game.chatAddress('https://hooks.slack.com/services/T000/B000/XXXX').chat, 'slack');
    for (const bad of [undefined, 'https://evil.test/x', 'https://discord.com/api/webhooks/../x?y', 'https://discord.com.evil.test/api/webhooks/1234567890']) {
      assert.throws(() => game.chatAddress(bad), /Discord or Slack/);
    }
  });
  it('write news that cannot mention anyone', () => {
    assert.deepEqual(game.chatMessage('discord', '@everyone', { type: 'went', at: 0, about: 'pond' }), { content: 'everyone went to the pond', allowed_mentions: { parse: [] } });
    assert.deepEqual(game.chatMessage('slack', 'Bo', { type: 'born', at: 0, about: '' }), { text: 'Bo was born' });
  });
});

describe('ways to travel', () => {
  const walker = () => {
    const p = game.createPet('a', 'Bo', 'u', 0);
    game.liveOn(p, 'u', 'play', 0);
    game.advance(p, game.HOUR);
    p.purse = 5;
    return p;
  };
  it('costs a fare to get there sooner, and energy to run', () => {
    const walked = walker(), rode = walker(), ran = walker();
    game.liveOn(walked, 'u', 'explore', game.HOUR);
    game.liveOn(rode, 'u', 'explore', game.HOUR, { way: 'taxi' });
    const energy = ran.needs.energy;
    game.liveOn(ran, 'u', 'explore', game.HOUR, { way: 'run' });
    assert.ok(Number(rode.busyUntil) < Number(walked.busyUntil));
    assert.equal(rode.purse, 2);
    assert.equal(ran.needs.energy, energy - 5);
  });
  it('refuses a fare the purse cannot pay and unknown ways', () => {
    const p = walker();
    p.purse = 0;
    assert.throws(() => { game.liveOn(p, 'u', 'explore', game.HOUR, { way: 'bus' }); }, /fare/);
    assert.throws(() => { game.liveOn(p, 'u', 'explore', game.HOUR, { way: 'rocket' }); }, /way to travel/);
  });
});

describe('asking', () => {
  it('names what is low, and whether they are too shy to say', () => {
    const p = game.createPet('a', 'Bo', 'u', 0);
    p.needs = { ...p.needs, food: 10, energy: 90, joy: 10 };
    p.nature.sociability = p.nurture.sociability = 10;
    assert.deepEqual(game.asking(p), { wants: ['food', 'play'], shy: true });
  });
});
