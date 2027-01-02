// Young inherit from two grown characters, with a little of their own.
import growth from '../rules/growth.json' with { type: 'json' };
import game from '../rules/game.json' with { type: 'json' };
import { hash } from './chance.ts';
import { DAY, RuleError, alive, clamp, guardian, must, range, stage, type Design, type Pet, type Trait } from './pet.ts';

const rule = growth.breed;

const half = (a: string, b: string) => '#' + [1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('');

/** Checks the pair and marks both, then says what their young is like. The caller creates it. */
export function breed(a: Pet, b: Pet, userId: string, childId: string, now: number): Design {
  if (a.id === b.id) throw new RuleError('it takes two');
  if (a.kind !== b.kind) throw new RuleError('they must be the same kind');
  for (const parent of [a, b]) {
    alive(parent, now);
    guardian(parent, userId);
    if (!rule.stages.includes(stage(parent, now))) throw new RuleError(`${parent.name} is not grown yet`);
    if (now - (parent.bredAt ?? -Infinity) < rule.cooldownDays * DAY) throw new RuleError(`${parent.name} needs more time`);
  }
  const [min, max] = range(game.pet.natureRange);
  const traits: Partial<Record<Trait, number>> = {};
  for (const t of ['trust', 'confidence', 'kindness', 'sociability'] as const) {
    const own = (hash(`${childId} ${t}`) % (rule.variation * 2 + 1)) - rule.variation;
    traits[t] = clamp(Math.round((a.nature[t] + b.nature[t]) / 2) + own, min, max);
  }
  a.bredAt = b.bredAt = now;
  const from = must([a, b][hash(childId) % 2]);
  return { kind: a.kind, species: from.species, color: half(a.color, b.color), traits, environment: a.environment && b.environment };
}
