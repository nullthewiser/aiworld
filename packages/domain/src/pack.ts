// A pack of models and textures somebody contributes. What it may contain is listed here and in ../rules.
import core from '../rules/abilities.json' with { type: 'json' };
import rules from '../rules/packs.json' with { type: 'json' };
import { whole } from './life.ts';
import { RuleError, must, type Need } from './pet.ts';

export interface PackAbility { name: string; title: string[]; rank: number; energy: number; hours: number; needs: Partial<Record<Need, number>> }
/** A path a pack adds. Titles are in English, French and Spanish. */
export interface PackPath { id: string; title: string[]; abilities: PackAbility[] }
export interface PackCharacter { model: string; size: number; /** In English, French and Spanish. */ title: string[]; idle: string; walk: string }
export interface Pack { id: string; title: string; author: string; licence: string; source?: string; models: string[]; textures: string[]; characters?: PackCharacter[]; paths?: PackPath[] }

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

const NEEDS: readonly string[] = ['food', 'energy', 'joy'];
const own = Object.values(core.paths) as { name: string }[][];
const taken = new Set(Object.keys(core.paths).concat(...own.map((abilities) => abilities.map((a) => a.name))));

const object = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? value as Record<string, unknown> : {});
const titles = (value: unknown): string[] => {
  if (!Array.isArray(value) || value.length !== 3) throw new RuleError('a title is needed in English, French and Spanish');
  return value.map((t) => text(t, 'a title in each language'));
};
const newName = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[a-z]{2,20}$/.test(value) || taken.has(value)) throw new RuleError('paths and abilities need new names in lower-case letters');
  return value;
};
const several = (value: unknown, most: number, what: string): unknown[] => {
  if (!Array.isArray(value) || !value.length || value.length > most) throw new RuleError(`a pack has 1 to ${most} ${what}`);
  return value;
};

// A pack path may only cheer or feed, within limits: it can never make coins or reach other people.
function ability(input: unknown): PackAbility {
  const a = object(input), { energy, hours, rank, gain } = rules.limits.paths;
  const needs: PackAbility['needs'] = {};
  for (const [need, by] of Object.entries(object(a.needs))) {
    if (!NEEDS.includes(need)) throw new RuleError('an ability can change food, energy or joy');
    needs[need as Need] = whole(by, 1, gain, 'a gain');
  }
  return {
    name: newName(a.name), title: titles(a.title), rank: whole(a.rank, 0, rank, 'a rank'), needs,
    energy: whole(a.energy, must(energy[0]), must(energy[1]), 'energy'), hours: whole(a.hours, must(hours[0]), must(hours[1]), 'hours'),
  };
}

const path = (input: unknown): PackPath => {
  const p = object(input);
  return { id: newName(p.id), title: titles(p.title), abilities: several(p.abilities, rules.limits.paths.abilities, 'abilities').map(ability) };
};

// A body a character can wear: one of the pack's own models, with the names of its standing and walking moves.
function character(input: unknown, models: string[]): PackCharacter {
  const c = object(input);
  const model = text(c.model, 'a model for each character'), size = c.size;
  if (!models.includes(model)) throw new RuleError('a character uses a model the pack lists');
  if (typeof size !== 'number' || !(size >= 0.1 && size <= 5)) throw new RuleError('a character size is from 0.1 to 5');
  return { model, size, title: titles(c.title), idle: text(c.idle, 'an idle move'), walk: text(c.walk, 'a walking move') };
}

export function packManifest(input: unknown): Pack {
  const p = (input ?? {}) as Record<string, unknown>;
  const id = text(p.id, 'an id'), licence = text(p.licence, 'a licence');
  if (!/^[a-z0-9-]{2,30}$/.test(id)) throw new RuleError('a pack id uses lower-case letters, numbers and dashes');
  // No NC or ND: the game is also sold commercially, and packs must be adaptable.
  if (!rules.licences.includes(licence)) throw new RuleError(`the licence must be one of ${rules.licences.join(', ')}`);
  const models = files(p.models, /^[a-z0-9_-]{1,40}\.glb$/, rules.limits.models, 'models');
  return {
    id, licence, title: text(p.title, 'a title'), author: text(p.author, 'an author'),
    ...(p.source === undefined ? {} : { source: text(p.source, 'a source') }),
    models,
    textures: files(p.textures, /^[a-z0-9_-]{1,40}\.(png|jpg)$/, rules.limits.textures, 'textures'),
    ...(p.characters === undefined ? {} : { characters: several(p.characters, rules.limits.characters, 'characters').map((c) => character(c, models)) }),
    ...(p.paths === undefined ? {} : { paths: several(p.paths, rules.limits.paths.most, 'paths').map(path) }),
  };
}

/** The bodies the installed packs offer. */
export const bodies: PackCharacter[] = rules.installed.characters;

/** The chosen body as it is stored with a character; nothing chosen stores nothing. */
export function chosenBody(model: string | undefined): { body?: string } {
  if (!model) return {};
  if (!bodies.some((b) => b.model === model)) throw new RuleError('no installed pack has that body');
  return { body: model };
}
