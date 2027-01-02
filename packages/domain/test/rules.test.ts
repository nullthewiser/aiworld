import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Ajv } from 'ajv';
import * as d from '../src/index.ts';

const read = (file: string): unknown => JSON.parse(readFileSync(new URL('../rules/' + file, import.meta.url), 'utf8'));

describe('rules files', () => {
  for (const name of ['game', 'policies', 'world']) {
    it(`${name}.json matches its schema`, () => {
      const validate = new Ajv().compile(read(name + '.schema.json') as object);
      assert.ok(validate(read(name + '.json')), JSON.stringify(validate.errors));
    });
  }
  it('refers only to life stages that exist, and defaults to private', () => {
    const stages = d.game.stages.map((s) => s.name);
    for (const job of Object.values(d.game.jobs)) for (const s of job.stages) assert.ok(stages.includes(s), s);
    assert.deepEqual(Object.values(d.policies.settings).map((levels) => levels[0]), ['nobody', false, false, false, false]);
  });
});

describe('locality and weather', () => {
  it('detects language, units and city on the device', () => {
    assert.deepEqual(d.detectLocality('fr-CA', 'America/Winnipeg'), { language: 'fr', units: 'celsius', city: 'Winnipeg' });
    assert.deepEqual(d.detectLocality('de-US', 'UTC'), { language: 'en', units: 'fahrenheit', city: '' });
  });
  it('turns weather into a scene', () => {
    assert.equal(d.sceneFor(73, -10, true).name, 'snow');
    assert.equal(d.sceneFor(61, 8, true).name, 'rain');
    assert.equal(d.sceneFor(0, -20, true).name, 'frozen');
    assert.equal(d.sceneFor(0, 20, false).night, true);
  });
});
