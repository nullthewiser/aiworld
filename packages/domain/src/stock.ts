// Ready-made characters to start from. Everything about one can still be changed before it is made.
import stock from '../rules/stock.json' with { type: 'json' };
import type { Design } from './pet.ts';

export interface StockCharacter { id: string; /** In English, French and Spanish. */ title: string[]; kind: 'animal' | 'person'; species?: string; color: string; traits: NonNullable<Required<Design>['traits']> }
export const stockCharacters = stock as unknown as StockCharacter[];
