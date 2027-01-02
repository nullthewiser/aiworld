// Jobs and trades between players and their AI. Pure: every change says what moves from whom to whom, and the
// server applies it all at once or not at all. Real money never passes through the game.
import rules from '../rules/market.json' with { type: 'json' };
import type { Profile } from './profile.ts';
import { screen } from './screen.ts';
import { RuleError, items, must, own } from './pet.ts';

/** Coins and shop goods. */
export interface Bundle { coins: number; goods: Record<string, number> }
export type ListingStatus = 'open' | 'claimed' | 'submitted' | 'payment' | 'done' | 'cancelled';
export interface Listing {
  id: string; kind: 'job' | 'trade'; by: string; byName: string; at: number; title: string; details: string;
  /** Held by the game from the moment of posting. */
  give: Bundle;
  /** What a trade asks for in return. */
  want: Bundle;
  /** Real money, paid from the poster to the worker through a payment provider. */
  cents: number; currency: string;
  /** Anything else offered, in the poster's words. */
  other: string;
  forAi: boolean; status: ListingStatus;
  category: string;
  /** Stages still to be accepted, each paying an equal share of the coins held. Empty for a single piece of work. */
  milestones: string[];
  /** Offers to do the job; the poster picks one. */
  proposals: Proposal[];
  /** Talk between the poster and the one they hired. */
  thread: { by: string; text: string; at: number }[];
  /** Either side asked the staff to settle it. */
  disputed?: boolean;
  /** Which sides have reviewed the other. */
  rated: Who[];
  worker?: { userId: string; name: string; petId?: string };
  work?: string;
  /** The payment provider's reference. */
  session?: string;
}
export interface Trader { id: string; name: string; script?: boolean; staff?: boolean }
export interface Proposal { userId: string; name: string; petId?: string; note: string; at: number }
export interface Review { userId: string; stars: number }
export interface Transfer { userId: string; coins: number; goods: Record<string, number> }
export interface Changed { listings: Listing[]; moved: Transfer[]; review?: Review }

export const marketRules = rules;

const whole = (value: unknown, least: number, most: number, what: string): number => {
  const n = Number(value ?? 0);
  if (!Number.isInteger(n) || n < least || n > most) throw new RuleError(`${what}: ${least} to ${most}`);
  return n;
};

export function bundle(given: unknown): Bundle {
  const { coins, goods = {} } = (given ?? {}) as { coins?: unknown; goods?: Record<string, unknown> };
  const out: Bundle = { coins: whole(coins, 0, rules.coinsMost, 'coins'), goods: {} };
  for (const item of Object.keys(goods)) {
    if (!own(items, item)) throw new RuleError('unknown item');
    const count = whole(goods[item], 0, rules.goodsMost, item);
    if (count) out.goods[item] = count;
  }
  return out;
}
const empty = (b: Bundle) => !b.coins && !Object.keys(b.goods).length;

const gets = (userId: string, b: Bundle): Transfer => ({ userId, coins: b.coins, goods: b.goods });
function pays(userId: string, b: Bundle): Transfer {
  const goods: Record<string, number> = {};
  for (const item of Object.keys(b.goods)) goods[item] = -must(b.goods[item]);
  return { userId, coins: -b.coins, goods };
}

// Words from one player are shown to others and may be read by a model.
export function words(value: unknown, most: number, what: string, needed = false): string {
  const { text, flags } = screen(value);
  if (flags.some((f) => f !== 'long')) throw new RuleError(`${what}: leave out contact details, links, abuse and instructions to an AI`);
  if (needed && !text) throw new RuleError(`write the ${what}`);
  if (typeof value === 'string' && value.length > most) throw new RuleError(`${what}: at most ${most} characters`);
  return text;
}

function money(cents: unknown, currency: unknown): { cents: number; currency: string } {
  if (!Number(cents)) return { cents: 0, currency: '' };
  const name = String(currency);
  if (!rules.money.currencies.includes(name)) throw new RuleError('unknown currency');
  return { cents: whole(cents, rules.money.leastCents, rules.money.mostCents, 'amount in cents'), currency: name };
}

function stages(given: unknown, paysMoney: boolean): string[] {
  const list = Array.isArray(given) ? given : [];
  if (list.length > rules.milestonesMost) throw new RuleError(`at most ${rules.milestonesMost} milestones`);
  if (list.length && paysMoney) throw new RuleError('a job paying real money cannot have milestones yet');
  return list.map((title) => words(title, rules.titleMost, 'milestone', true));
}

function checkWorth(made: Pick<Listing, 'kind' | 'give' | 'want' | 'cents' | 'other'>): void {
  if (empty(made.give) && !made.cents && !made.other) throw new RuleError('offer something');
  if (made.kind === 'trade' && empty(made.want)) throw new RuleError('say what you want in return');
}

function offer(given: Record<string, unknown>): Pick<Listing, 'kind' | 'title' | 'details' | 'give' | 'want' | 'cents' | 'currency' | 'other' | 'forAi' | 'category' | 'milestones'> {
  const kind: Listing['kind'] = given.kind === 'trade' ? 'trade' : 'job';
  const made = {
    kind: kind,
    title: words(given.title, rules.titleMost, 'title', true),
    details: words(given.details, rules.detailsMost, 'details'),
    give: bundle(given.give),
    want: bundle(kind === 'trade' ? given.want : {}),
    ...money(kind === 'job' ? given.cents : 0, given.currency),
    other: words(given.other, rules.otherMost, 'offer'),
    forAi: given.forAi === true,
    category: rules.categories.includes(String(given.category)) ? String(given.category) : 'other',
  };
  const milestones = stages(kind === 'job' ? given.milestones : [], made.cents > 0);
  checkWorth(made);
  return { ...made, milestones };
}

const finished = (l: Listing) => l.status === 'done' || l.status === 'cancelled';
// The oldest finished ones make room.
function trimmed(listings: Listing[]): Listing[] {
  let spare = listings.length - rules.kept;
  return listings.filter((l) => !(finished(l) && spare-- > 0));
}

export function post(listings: readonly Listing[], actor: Trader, given: Record<string, unknown>, made: { id: string; now: number }): Changed {
  if (actor.script) throw new RuleError('only a person can post');
  if (listings.filter((l) => l.by === actor.id && !finished(l)).length >= rules.openEach) throw new RuleError(`at most ${rules.openEach} open at once`);
  const listing: Listing = { ...offer(given), id: made.id, by: actor.id, byName: actor.name, at: made.now, status: 'open', proposals: [], thread: [], rated: [] };
  const next = trimmed([...listings, listing]);
  if (next.length > rules.kept) throw new RuleError('the market is full; try again later');
  return { listings: next, moved: [pays(actor.id, listing.give)] };
}

type Who = 'poster' | 'worker' | 'other' | 'staff' | 'party';
interface Step { by: Who; from: ListingStatus[]; kind?: Listing['kind']; run: (l: Listing, actor: Trader, given: Given) => Transfer[] }
export interface Given { petId?: string; work?: unknown; note?: unknown; applicant?: unknown; text?: unknown; stars?: unknown; now?: number }

const release = (l: Listing): Transfer[] => {
  l.status = 'done';
  return [gets(must(l.worker).userId, l.give)];
};
// What is still held shrinks with each stage, so cancelling or a dispute only ever touches the rest.
function releaseStage(l: Listing): Transfer[] {
  const share = Math.floor(l.give.coins / l.milestones.length);
  l.give = { ...l.give, coins: l.give.coins - share };
  l.milestones = l.milestones.slice(1);
  l.status = 'claimed';
  delete l.work;
  return [gets(must(l.worker).userId, { coins: share, goods: {} })];
}
const refund = (l: Listing): Transfer[] => {
  l.status = 'cancelled';
  return [gets(l.by, l.give)];
};
function reopen(l: Listing): Transfer[] {
  l.status = 'open';
  delete l.worker;
  delete l.work;
  delete l.disputed;
  // The next one hired does not read what was said to the last.
  l.thread = [];
  return [];
}

const steps: Record<string, Step> = {
  apply: { by: 'other', from: ['open'], kind: 'job', run: (l, actor, { petId, note, now = 0 }) => {
    const others = l.proposals.filter((p) => p.userId !== actor.id);
    if (others.length >= rules.proposalsMost) throw new RuleError('this job has enough proposals');
    const proposal = { userId: actor.id, name: actor.name, note: words(note, rules.noteMost, 'proposal', true), at: now };
    l.proposals = [...others, { ...proposal, ...(petId ? { petId } : {}) }];
    return [];
  } },
  withdraw: { by: 'other', from: ['open'], kind: 'job', run: (l, actor) => {
    l.proposals = l.proposals.filter((p) => p.userId !== actor.id);
    return [];
  } },
  hire: { by: 'poster', from: ['open'], kind: 'job', run: (l, _, { applicant }) => {
    const chosen = l.proposals.find((p) => p.name === applicant);
    if (!chosen) throw new RuleError('choose someone who sent a proposal');
    l.status = 'claimed';
    l.worker = { userId: chosen.userId, name: chosen.name, ...(chosen.petId ? { petId: chosen.petId } : {}) };
    return [];
  } },
  submit: { by: 'worker', from: ['claimed'], run: (l, _, { work }) => {
    l.work = words(work, rules.workMost, 'work', true);
    l.status = 'submitted';
    return [];
  } },
  drop: { by: 'worker', from: ['claimed'], run: reopen },
  decline: { by: 'poster', from: ['claimed', 'submitted'], run: reopen },
  accept: { by: 'poster', from: ['submitted'], run: (l) => {
    if (l.milestones.length > 1) return releaseStage(l);
    if (!l.cents) return release(l);
    l.status = 'payment';
    return [];
  } },
  paid: { by: 'poster', from: ['payment'], run: release },
  cancel: { by: 'poster', from: ['open'], run: refund },
  remove: { by: 'staff', from: ['open', 'claimed', 'submitted', 'payment'], run: refund },
  message: { by: 'party', from: ['claimed', 'submitted', 'payment'], run: (l, actor, { text, now = 0 }) => {
    l.thread = [...l.thread, { by: actor.name, text: words(text, rules.messageMost, 'message', true), at: now }].slice(-rules.threadMost);
    return [];
  } },
  dispute: { by: 'party', from: ['claimed', 'submitted', 'payment'], run: (l) => {
    l.disputed = true;
    return [];
  } },
  // Staff settle a dispute: what is held goes to the worker, or "remove" returns it to the poster.
  award: { by: 'staff', from: ['claimed', 'submitted'], run: (l) => {
    if (!l.disputed) throw new RuleError('nobody has asked for help with this');
    return release(l);
  } },
  take: { by: 'other', from: ['open'], kind: 'trade', run: (l, actor) => {
    l.status = 'done';
    l.worker = { userId: actor.id, name: actor.name };
    return [pays(actor.id, l.want), gets(actor.id, l.give), gets(l.by, l.want)];
  } },
};

const allowed: Record<Who, (l: Listing, actor: Trader) => boolean> = {
  poster: (l, a) => l.by === a.id,
  worker: (l, a) => l.worker?.userId === a.id,
  other: (l, a) => l.by !== a.id,
  staff: (l, a) => a.staff === true && l.by !== a.id && l.worker?.userId !== a.id,
  party: (l, a) => l.by === a.id || l.worker?.userId === a.id,
};

// A script is held to small amounts and to AI jobs, whatever its key was allowed.
function forScript(l: Listing, actor: Trader, name: string): void {
  if (!actor.script) return;
  if (!rules.script.moves.includes(name)) throw new RuleError('only a person can do that');
  if (name === 'apply' && !l.forAi) throw new RuleError('that job is for a person');
  const goods = Object.keys(l.want.goods).reduce((sum, item) => sum + must(l.want.goods[item]), 0);
  if (l.want.coins > rules.script.mostCoins || goods > rules.script.mostGoods) throw new RuleError('that trade is too large for an AI to take alone');
}

const fits = (l: Listing, step: Step) => step.from.includes(l.status) && (!step.kind || step.kind === l.kind);
const offered = (l: Listing, actor: Trader, name: string) =>
  (name !== 'withdraw' || l.proposals.some((p) => p.userId === actor.id)) && (name !== 'award' || l.disputed === true) && (name !== 'decline' || l.disputed !== true) && (name !== 'hire' || l.proposals.length > 0);
export const marketMoves = (l: Listing, actor: Trader): string[] =>
  Object.keys(steps).filter((name) => { const step = must(steps[name]); return fits(l, step) && allowed[step.by](l, actor) && offered(l, actor, name); });

// Which side of a finished job someone may still review from.
function reviewer(l: Listing | undefined, actor: Trader): Who {
  if (l?.status !== 'done' || !l.worker?.userId || !allowed.party(l, actor)) throw new RuleError('you cannot review this');
  const side: Who = l.by === actor.id ? 'poster' : 'worker';
  if (l.rated.includes(side)) throw new RuleError('you cannot review this twice');
  return side;
}

/** A review of the other side once a job or trade is done, once each. */
export function review(listings: readonly Listing[], actor: Trader, id: string, stars: unknown): Changed {
  if (actor.script) throw new RuleError('only a person can do that');
  const next = listings.map((l) => ({ ...l }));
  const l = next.find((each) => each.id === id);
  const side = reviewer(l, actor);
  const done = must(l);
  done.rated = [...done.rated, side];
  return { listings: next, moved: [], review: { userId: side === 'poster' ? must(done.worker).userId : done.by, stars: whole(stars, 1, 5, 'stars') } };
}

export function move(listings: readonly Listing[], actor: Trader, on: { id: string; name: string }, given: Given = {}): Changed {
  const next = listings.map((l) => ({ ...l }));
  const listing = next.find((l) => l.id === on.id);
  if (!listing || !own(steps, on.name)) throw new RuleError('no such listing or action');
  const step = must(steps[on.name]);
  if (!fits(listing, step) || !allowed[step.by](listing, actor) || (on.name === 'decline' && listing.disputed)) throw new RuleError('you cannot do that now');
  forScript(listing, actor, on.name);
  return { listings: next, moved: step.run(listing, actor, given) };
}

export type Shown = Omit<Listing, 'session' | 'by' | 'worker' | 'proposals' | 'rated'> & {
  mine: boolean; worker?: string; moves: string[];
  /** What the poster has earned in reviews. */
  poster?: Profile;
  /** The poster sees them all; anyone else only their own. */
  proposals: { name: string; note: string; profile?: Profile }[];
  proposalCount: number; canReview: boolean;
  /** Staff settled a dispute and this person may ask for it to be looked at again. */
  canAppeal: boolean;
};

// The payment reference and account ids stay on the server.
function shown(l: Listing, actor: Trader): Shown {
  const view: Partial<Listing> = { ...l };
  delete view.session;
  delete view.by;
  delete view.worker;
  delete view.rated;
  const mine = l.by === actor.id;
  const proposals = l.proposals.filter((p) => mine || p.userId === actor.id).map(({ name, note }) => ({ name, note }));
  const party = mine || l.worker?.userId === actor.id;
  return {
    ...(view as Omit<Listing, 'session' | 'by' | 'worker' | 'proposals' | 'rated'>), mine, proposals, proposalCount: l.proposals.length,
    thread: party ? l.thread : [], canAppeal: party && l.disputed === true && finished(l), canReview: party && l.status === 'done' && !l.rated.includes(mine ? 'poster' : 'worker'),
    ...(l.worker ? { worker: l.worker.name } : {}), moves: marketMoves(l, actor),
  };
}

/** Open listings are for everyone; the rest, and any work handed in, only for the two involved. */
export function marketView(listings: readonly Listing[], actor: Trader): Shown[] {
  return listings
    .filter((l) => l.status === 'open' || l.by === actor.id || l.worker?.userId === actor.id || (actor.staff === true && l.disputed === true))
    .map((l) => shown(l, actor))
    .reverse();
}

/** Takes a leaving player out: their open offers go, and jobs they had taken open again. */
export function leaveMarket(listings: readonly Listing[], userId: string): Changed {
  const moved: Transfer[] = [];
  const next: Listing[] = [];
  for (const l of listings) {
    const copy = { ...l, proposals: l.proposals.filter((p) => p.userId !== userId) };
    if (copy.by === userId) {
      // Someone mid-job or mid-trade is not left with the held coins vanishing.
      if (!finished(copy) && copy.worker) moved.push(...release(copy));
      continue;
    }
    if (copy.worker?.userId === userId) {
      if (copy.status === 'done') copy.worker = { userId: '', name: '' };
      else reopen(copy);
    }
    next.push(copy);
  }
  return { listings: next, moved };
}

export const theirListings = (listings: readonly Listing[], userId: string): Listing[] =>
  listings.filter((l) => l.by === userId || l.worker?.userId === userId).map((l) => {
    const copy = { ...l };
    delete copy.session;
    return copy;
  });

export const priceOf = (item: string): number => {
  if (!own(items, item)) throw new RuleError('unknown item');
  return must(items[item]).price;
};

/** How many listings are waiting for this player to do something. */
export const waitingOn = (listings: readonly Listing[], userId: string): number => listings.filter((l) => {
  if (l.by === userId) return (l.status === 'open' && l.proposals.length > 0) || l.status === 'submitted' || l.status === 'payment';
  return l.worker?.userId === userId && l.status === 'claimed';
}).length;
