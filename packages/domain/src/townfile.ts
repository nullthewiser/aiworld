// A town somebody built. It comes from another person, so only what is listed here is accepted.
import town from '../../../levels/town.json' with { type: 'json' };
import packs from '../rules/packs.json' with { type: 'json' };
import { RuleError } from './pet.ts';

export interface TownPlace { name: string; x: number; z: number; color: string; model?: string; size?: number }
export interface TownProp { model: string; x: number; z: number; turn?: number; size?: number }
/** `ground` is a texture from an installed pack. */
export interface TownFile { places: TownPlace[]; scenery: TownProp[]; ground?: string }

const MOST_PROPS = 300;
const EDGE = 15;
const installed: { models: string[]; textures: string[] } = packs.installed;
// Only models that ship with the game or an installed pack: a file can never point anywhere else.
const known = new Set([...town.places.map((p) => ('model' in p ? String(p.model) : '')).filter(Boolean), ...town.scenery.map((s) => s.model), ...installed.models]);
const textures = new Set(installed.textures);
const names = town.places.map((p) => p.name);

const number = (value: unknown, min: number, max: number): number => {
  if (typeof value !== 'number' || !(value >= min && value <= max)) throw new RuleError('the town file has a number out of range');
  return value;
};
const record = (value: unknown): Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) throw new RuleError('this is not a town file');
  return value as Record<string, unknown>;
};
const model = (value: unknown): string => {
  if (typeof value !== 'string' || !known.has(value)) throw new RuleError('the town file uses a model this game does not have');
  return value;
};
const texture = (value: unknown): string => {
  if (typeof value !== 'string' || !textures.has(value)) throw new RuleError('the town file uses a texture this game does not have');
  return value;
};
const spot = (entry: Record<string, unknown>) => ({ x: number(entry.x, -EDGE, EDGE), z: number(entry.z, -EDGE, EDGE), ...(entry.size === undefined ? {} : { size: number(entry.size, 0.1, 12) }) });

/** Rebuilt field by field, so nothing else in the file survives. */
export function townFile(input: unknown): TownFile {
  const { places, scenery = [], ground } = record(input);
  if (!Array.isArray(places) || !Array.isArray(scenery) || scenery.length > MOST_PROPS) throw new RuleError('this is not a town file');
  const read = places.map(record);
  // Characters go to these by name, so each must be there exactly once.
  if (read.length !== names.length || !names.every((n) => read.some((p) => p.name === n))) throw new RuleError(`a town needs these places: ${names.join(', ')}`);
  return {
    ...(ground === undefined ? {} : { ground: texture(ground) }),
    places: read.map((p) => {
      const color = typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : '#888888';
      return { name: p.name as string, color, ...spot(p), ...(p.model === undefined ? {} : { model: model(p.model) }) };
    }),
    scenery: scenery.map(record).map((s) => ({ model: model(s.model), ...spot(s), ...(s.turn === undefined ? {} : { turn: number(s.turn, -360, 360) }) })),
  };
}
