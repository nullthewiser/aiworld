// Things data names in English, French and Spanish, in that order, shown in the player's language.
import { settings } from './settings.ts';

export const titled = (title: string[] | undefined): string | undefined => title?.[Math.max(0, ['en', 'fr', 'es'].indexOf(settings.language))];
