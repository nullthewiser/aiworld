// Names for paths and abilities: ours come from the messages, and a pack brings its own.
import { useI18n } from 'vue-i18n';
import { abilityTitles, pathTitles } from '@creature/domain';
import { settings } from './settings.ts';

function magicNames(t: (key: string) => string) {
  const named = (titles: Record<string, string[]>, key: string, message: string) => titles[key]?.[Math.max(0, ['en', 'fr', 'es'].indexOf(settings.language))] ?? t(message + key);
  return {
    pathName: (path: string) => named(pathTitles, path, 'magic.paths.'),
    abilityName: (ability: string) => named(abilityTitles, ability, 'magic.do.'),
  };
}

export const useMagicNames = () => magicNames(useI18n().t);
