// Contact between characters and people, privacy settings and shared guardianship.
import { neighbours } from './outings.ts';
import { RuleError, must, dayOf, gestures, settingLevels, holds, own, pick, advance, temperament, alive, guardian, apply, game, policies } from './pet.ts';
import type { Arrangement, Settings, Pet } from './pet.ts';

// Social contact. Everything here is off until the guardians turn it on.
export interface Relation { friend: boolean; blocked: boolean }

// Who may do what is decided by rules/policies.json.
export function allowed(policy: keyof typeof policies.allow, pet: Pet, userId: string, r: Relation, other?: Pet): boolean {
  return holds(policies.allow[policy], {
    isGuardian: pet.guardians.some((g) => g.userId === userId),
    isInvited: pet.invites.some((i) => i.userId === userId),
    isFriend: r.friend, isBlocked: r.blocked, settings: pet.settings, otherSettings: other?.settings ?? {},
  });
}
export const canSee = (pet: Pet, userId: string, r: Relation) => allowed('see', pet, userId, r);
const forget = (seen: Record<string, number>, today: number) => {
  const kept: Record<string, number> = {};
  for (const k in seen) if (must(seen[k]) >= today) kept[k] = must(seen[k]);
  return kept;
};
// Once a day per key, with a daily ceiling so a crowd cannot reshape a personality.
function once(pet: Pet, key: string, now: number): boolean {
  const today = dayOf(now);
  pet.seen = forget(pet.seen, today);
  if (pet.seen[key] === today || Object.keys(pet.seen).length >= game.social.dailyEncounterLimit) return false;
  pet.seen[key] = today;
  return true;
}
function outsider(pet: Pet, userId: string, now: number) {
  advance(pet, now);
  alive(pet, now);
  if (pet.guardians.some((g) => g.userId === userId)) throw new RuleError('guardians use care actions');
}
export function visit(pet: Pet, userId: string, now: number, r: Relation): boolean {
  outsider(pet, userId, now);
  if (!allowed('visit', pet, userId, r)) throw new RuleError('visits are not open to you');
  if (!once(pet, 'visit:' + userId, now)) return false;
  apply(pet, game.social.visit);
  return true;
}
// Fixed gestures instead of free text, until there is moderation.
export function gesture(pet: Pet, userId: string, name: string, now: number, r: Relation): boolean {
  outsider(pet, userId, now);
  if (!allowed('gesture', pet, userId, r)) throw new RuleError('gestures are not open to you');
  const effect = pick(gestures, name, 'gesture');
  if (!once(pet, 'gesture:' + userId, now)) return false;
  apply(pet, effect);
  return true;
}
// Two animals meet: each is nudged a little towards the other's kindness.
export function meet(a: Pet, b: Pet, now: number, r: Relation): boolean {
  if (a.id === b.id) throw new RuleError('pick two different pets');
  advance(a, now); advance(b, now); alive(a, now); alive(b, now);
  if (!allowed('meet', a, '', r, b)) throw new RuleError('both homes must allow meetings, and be friends');
  const ka = temperament(a).kindness, kb = temperament(b).kindness;
  if (a.seen['meet:' + b.id] === dayOf(now) || b.seen['meet:' + a.id] === dayOf(now)) return false;
  if (!once(a, 'meet:' + b.id, now) || !once(b, 'meet:' + a.id, now)) return false;
  const lean = (theirs: number, mine: number) => Math.sign(theirs - mine) * game.social.meet.kindnessPull;
  apply(a, game.social.meet);
  apply(b, game.social.meet);
  neighbours(a, b);
  apply(a, { nurture: { kindness: lean(kb, ka) } });
  apply(b, { nurture: { kindness: lean(ka, kb) } });
  return true;
}

// Tightening privacy takes effect at once; opening up needs every guardian to agree.
export function setSetting(pet: Pet, userId: string, key: string, value: unknown): boolean {
  guardian(pet, userId);
  const levels = own(settingLevels, key) ? must(settingLevels[key]) : [];
  if (!levels.includes(value)) throw new RuleError('unknown setting');
  const k = key as keyof Settings;
  // A setting added since they were born starts at its tightest.
  const tighter = levels.indexOf(value) <= levels.indexOf(pet.settings[k] ?? levels[0]);
  let p = pet.proposals.find((x) => x.key === k && x.value === value);
  if (!tighter) {
    if (!p) { p = { key: k, value, approvals: [] }; pet.proposals.push(p); }
    const approvals = p.approvals;
    if (!approvals.includes(userId)) approvals.push(userId);
    if (!pet.guardians.every((g) => approvals.includes(g.userId))) return false;
  }
  pet.settings = { ...pet.settings, [k]: value };
  pet.proposals = pet.proposals.filter((x) => x.key !== k);
  return true;
}

// Co-parenting needs consent from both sides.
export function invite(pet: Pet, from: string, userId: string, share: number, arrangement: Arrangement): void {
  guardian(pet, from);
  if (arrangement !== 'couple' && arrangement !== 'co-parents') throw new RuleError('arrangement must be couple or co-parents');
  const f = game.family;
  if (!(share >= f.minShare && share <= f.maxShare)) throw new RuleError(`share must be between ${f.minShare} and ${f.maxShare}`);
  if (pet.guardians.some((g) => g.userId === userId)) throw new RuleError('already a guardian');
  if (pet.guardians.length >= game.family.maxGuardians) throw new RuleError('too many guardians');
  pet.invites = pet.invites.filter((i) => i.userId !== userId).concat({ userId, from, share, arrangement });
}
export function accept(pet: Pet, userId: string, now: number): void {
  advance(pet, now);
  const offer = pet.invites.find((i) => i.userId === userId);
  if (!offer) throw new RuleError('no invitation');
  if (pet.guardians.length >= game.family.maxGuardians) throw new RuleError('too many guardians');
  for (const g of pet.guardians) g.share *= 1 - offer.share;
  pet.guardians.push({ userId, share: offer.share, joinedAt: now, days: [] });
  pet.arrangement = offer.arrangement;
  pet.invites = pet.invites.filter((i) => i.userId !== userId);
}
export function leave(pet: Pet, userId: string): void {
  guardian(pet, userId);
  if (pet.guardians.length === 1) throw new RuleError('the last guardian cannot leave');
  pet.guardians = pet.guardians.filter((g) => g.userId !== userId);
  const total = pet.guardians.reduce((s, g) => s + g.share, 0);
  for (const g of pet.guardians) g.share /= total;
  if (pet.guardians.length === 1) pet.arrangement = 'single';
  pet.invites = pet.invites.filter((i) => i.from !== userId);
  for (const p of pet.proposals) p.approvals = p.approvals.filter((id) => id !== userId);
}
