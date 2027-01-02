import './dom.ts';
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import { createApp, defineComponent, h } from 'vue';
import { createI18n } from 'vue-i18n';
import { useMagicNames } from '../src/magic.ts';
import { settings } from '../src/settings.ts';

describe('names of paths and abilities', () => {
  it('come from a pack in the chosen language, or from the messages', () => {
    let names: ReturnType<typeof useMagicNames> | undefined;
    const app = createApp(defineComponent({ setup() { names = useMagicNames(); return () => h('div'); } }));
    app.use(createI18n({ legacy: false, locale: 'en', messages: { en: { magic: { paths: { bard: 'Bard' }, do: { tune: 'Hum' } } } } }));
    app.mount(document.createElement('div'));
    const before = settings.language;
    settings.language = 'fr';
    assert.deepEqual([names?.pathName('lamplighter'), names?.abilityName('kindle')], ['Allumeur de réverbères', 'Allumer une lampe']);
    assert.deepEqual([names?.pathName('bard'), names?.abilityName('tune')], ['Bard', 'Hum']);
    settings.language = 'en';
    assert.equal(names?.pathName('lamplighter'), 'Lamplighter');
    settings.language = before;
    app.unmount();
  });
});
