export type Need = 'food' | 'energy' | 'joy';
export type ActionName = 'eat' | 'sleep' | 'swim' | 'build';
export type Needs = Record<Need, number>;
export interface Profile { name: string; species: string; likes: Record<ActionName, number> }
export interface State { tick: number; needs: Needs; journal: string[]; last?: ActionName }

export const ACTIONS: Record<ActionName, { place: string; effect: Needs }> = {
  eat:   { place: 'grove', effect: { food: 35, energy: 0, joy: 5 } },
  sleep: { place: 'lodge', effect: { food: 0, energy: 40, joy: 0 } },
  swim:  { place: 'pond',  effect: { food: -5, energy: -10, joy: 30 } },
  build: { place: 'dam',   effect: { food: -10, energy: -15, joy: 45 } },
};

const clamp = (n: number) => Math.max(0, Math.min(100, n));

export const newState = (): State => ({ tick: 0, needs: { food: 70, energy: 70, joy: 50 }, journal: [] });

// A "brain" picks the next action. A model-backed brain can replace this one later.
export type Brain = (state: State, profile: Profile) => ActionName;

export const rulesBrain: Brain = (state, profile) => {
  const score = (name: ActionName) => {
    const { effect } = ACTIONS[name];
    let total = 0;
    for (const need of Object.keys(effect) as Need[]) {
      const now = state.needs[need];
      const gain = clamp(now + effect[need]) - now;
      total += gain * (100 - now) ** 2;
    }
    const boredom = name === state.last ? 0.5 : 1;
    return total > 0 ? total * profile.likes[name] * boredom : total;
  };
  const [first, ...others] = Object.keys(ACTIONS) as [ActionName, ...ActionName[]];
  return others.reduce((best, n) => (score(n) > score(best) ? n : best), first);
};

export function tick(state: State, profile: Profile, brain: Brain = rulesBrain): State {
  const action = brain(state, profile);
  const { place, effect } = ACTIONS[action];
  const needs: Needs = {
    food: clamp(state.needs.food - 6 + effect.food),
    energy: clamp(state.needs.energy - 5 + effect.energy),
    joy: clamp(state.needs.joy - 4 + effect.joy),
  };
  const entry = `${profile.name} went to the ${place} to ${action}.`;
  return { tick: state.tick + 1, needs, last: action, journal: [...state.journal, entry].slice(-50) };
}
