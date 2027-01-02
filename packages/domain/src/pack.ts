// A pack of models and textures somebody contributes. What it may contain is listed here and in ../rules.
import rules from '../rules/packs.json' with { type: 'json' };
import { RuleError } from './pet.ts';

export interface Pack { id: string; title: string; author: string; licence: string; source?: string; models: string[]; textures: string[] }

export const packRules = rules;

const text = (value: unknown, what: string): string => {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) throw new RuleError(`the pack needs ${what}`);
  return value;
};

function files(value: unknown, pattern: RegExp, most: number, what: string): string[] {
  const list = value ?? [];
  if (!Array.isArray(list) || list.length > most || !list.every((f) => typeof f === 'string' && pattern.test(f))) throw new RuleError(`the pack has a bad list of ${what}`);
  return list as string[];
}

export function packManifest(input: unknown): Pack {
  const p = (input ?? {}) as Record<string, unknown>;
  const id = text(p.id, 'an id'), licence = text(p.licence, 'a licence');
  if (!/^[a-z0-9-]{2,30}$/.test(id)) throw new RuleError('a pack id uses lower-case letters, numbers and dashes');
  // No NC or ND: the game is also sold commercially, and packs must be adaptable.
  if (!rules.licences.includes(licence)) throw new RuleError(`the licence must be one of ${rules.licences.join(', ')}`);
  return {
    id, licence, title: text(p.title, 'a title'), author: text(p.author, 'an author'),
    ...(p.source === undefined ? {} : { source: text(p.source, 'a source') }),
    models: files(p.models, /^[a-z0-9_-]{1,40}\.glb$/, rules.limits.models, 'models'),
    textures: files(p.textures, /^[a-z0-9_-]{1,40}\.(png|jpg)$/, rules.limits.textures, 'textures'),
  };
}
