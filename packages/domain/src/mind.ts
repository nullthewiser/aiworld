// What a character can choose to do on its own.
import mind from '../rules/mind.json' with { type: 'json' };

export { mind };
export type Doing = keyof typeof mind.actions;
export const DOINGS = Object.keys(mind.actions) as Doing[];
export const isDoing = (value: unknown): value is Doing => DOINGS.includes(value as Doing);
