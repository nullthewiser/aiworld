// A small picture as letters, one for each square, so that a person or a model can write one down.
import rules from '../rules/commons.json' with { type: 'json' };
import { RuleError } from './pet.ts';

export const picture = rules.picture as { side: number; blank: string; colours: Record<string, string> };
export const blankPicture = (): string => picture.blank.repeat(picture.side * picture.side);

const isColour = (letter: string) => Object.prototype.hasOwnProperty.call(picture.colours, letter);

/** The letters of a picture, with the line breaks and spaces a writer may add taken out. */
export function readPicture(value: unknown): string {
  const cells = typeof value === 'string' ? value.split(/\s+/).join('') : '';
  if (cells.length !== picture.side * picture.side || !Array.from(cells).every(isColour)) throw new RuleError('that is not a picture');
  if (cells === blankPicture()) throw new RuleError('draw something first');
  return cells;
}

/** The rows of a picture found in a longer answer, or nothing if there are not enough. */
export function pictureIn(text: string): string | undefined {
  const rows = text.split('\n').map((line) => line.split(/\s+/).join('')).filter((line) => line.length === picture.side && Array.from(line).every(isColour));
  const cells = rows.slice(0, picture.side).join('');
  return rows.length >= picture.side && cells !== blankPicture() ? cells : undefined;
}
