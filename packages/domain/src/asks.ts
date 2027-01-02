// What a character would like from whoever is looking after it. A shy one hints instead of asking.
import rules from '../rules/asks.json' with { type: 'json' };
import { holds, temperament, type Pet } from './pet.ts';

export interface Asks { wants: string[]; shy: boolean }

export const asking = (pet: Pet): Asks => ({
  wants: rules.asks.filter((a) => holds(a.when, pet.needs)).map((a) => a.name),
  shy: temperament(pet).sociability < rules.shyBelow,
});
