// Things players keep together: a library, jobs, contributions, votes, journals, messages, shared building and
// more. One engine enforces who may see and do what; each collection is data in ../rules/commons.json.
import rules from '../rules/commons.json' with { type: 'json' };
import { HOUR, RuleError, dayOf, must, pick, type Pet } from './pet.ts';
import { readPicture } from './picture.ts';
import { screen } from './screen.ts';
import { townFile } from './townfile.ts';

export interface Choice { value: string; title: string[] }
export interface Field { name: string; type: 'text' | 'long' | 'number' | 'choice' | 'picture'; title: string[]; min?: number; max?: number; optional?: boolean; choices?: Choice[]; /** Needed after all when another field holds this. */ when?: { field: string; is: string } }
export interface Move {
  by: 'anyone' | 'other' | 'owner' | 'staff' | 'target' | 'claimer';
  from: string[]; to?: string; title: string[]; once?: boolean; group?: string; clears?: string; takes?: string;
  /** Coins the game gives when this move is made: to whom, how many (a field of the entry) and the most. */
  pays?: { to: 'owner' | 'claimer'; field: string; most: number; /** Free AI tokens for today that go with each coin. */ ai?: number; /** A correction: the coins are taken back. */ back?: boolean };
  passes?: { count: number; to: string; against?: string }; agree?: { count: number; to: string };
}
export interface Collection {
  title: string[]; create: 'anyone' | 'staff'; start: string; visible: 'all' | 'approved' | 'own' | 'shared' | 'parties';
  perDay: number; private?: boolean; /** A character may make this move for the people who look after it, while doing one thing. */ lend?: { move: string; while: string; energy: number; least: number };
  /** What a build takes, by what was chosen: things brought from beyond the town, then hours once enough hands have helped. */
  works?: { field: string; hours: Record<string, number>; finds: Record<string, Record<string, number>> };
  /** An owner may offer a new version of a live entry; once that one is live too, the earlier one steps back. */
  versions?: { live: string; old: string };
  /** One kind of entry may carry a file the game reads. It is checked against that file's shape before it is taken. */
  file?: { kind: string; field: string };
  /** Coins it takes to add one, by what was chosen. */ costs?: { field: string; coins: Record<string, number> }; fields: Field[]; moves: Record<string, Move>;
  board?: { amount: string; show: string; status: string; badges?: { name: string; from: number }[] };
}
export interface Entry {
  id: string; by: string; byName: string; at: number; status: string;
  fields: Record<string, string | number>;
  joined: Record<string, string[]>;
  results?: Record<string, string>;
  /** When a finished build is done being put up. */ readyAt?: number;
  /** Which version this is, and the entry it takes the place of. */ version?: number; replaces?: string;
}
export interface Actor { id: string; name: string; staff: boolean }
/** An entry as one person may see it, with what they may do to it. */
export interface Seen { id: string; byName: string; mine: boolean; at: number; status: string; fields: Entry['fields']; counts: Record<string, number>; moves: string[]; result?: string; readyAt?: number; version?: number }

export const collections = rules.collections as unknown as Record<string, Collection>;
export const collection = (id: unknown): Collection => pick(collections, String(id), 'collection');

function words(value: unknown, field: Field, actor: Actor): string {
  const { text, flags } = screen(value);
  if (flags.includes('abuse')) throw new RuleError('that is not a kind thing to write');
  if (flags.includes('contact') && !actor.staff) throw new RuleError('leave out phone numbers, addresses and links');
  if (!text && !field.optional) throw new RuleError(`${must(field.title[0])} is needed`);
  if (typeof value === 'string' && value.length > must(field.max)) throw new RuleError(`${must(field.title[0])} is too long`);
  return text;
}

// Leaving out an optional choice means the first, which changes nothing.
function chosen(value: unknown, field: Field): string {
  const picked = value === undefined && field.optional ? field.choices?.[0]?.value : value;
  if (!field.choices?.some((c) => c.value === picked)) throw new RuleError(`choose ${must(field.title[0])}`);
  return picked as string;
}

function bounded(value: unknown, field: Field): number {
  const [min, max] = [field.min ?? 0, must(field.max)];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw new RuleError(`${must(field.title[0])} must be from ${min} to ${max}`);
  return value;
}

type Reader = (value: unknown, field: Field, actor: Actor) => string | number;
const readers: Record<string, Reader> = { choice: chosen, number: bounded, picture: readPicture };
const read: Reader = (value, field, actor) => (readers[field.type] ?? words)(value, field, actor);

// Words that start like a file are meant as one: anything else is a description, and stays as written.
function checkFile(rule: Collection, fields: Entry['fields']): void {
  const body = String(fields[rule.file?.field ?? '']);
  if (fields.kind !== rule.file?.kind || !body.startsWith('{')) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new RuleError('this is not a town file');
  }
  townFile(parsed);
}

export const costOf = (rule: Collection, given: Record<string, unknown>): number =>
  (rule.costs ? rule.costs.coins[String(given[rule.costs.field])] ?? 0 : 0);

export function payout(entries: Entry[], rule: Collection, { id, name }: { id: string; name: string }): { userId: string; coins: number }[] {
  const pays = rule.moves[name]?.pays;
  const entry = entries.find((e) => e.id === id);
  if (!pays || !entry) return [];
  const coins = Math.min(pays.most, Number(entry.fields[pays.field]) || 0) * (pays.back ? -1 : 1);
  const to = pays.to === 'owner' ? [entry.by] : entry.joined.claim ?? [];
  return coins ? to.map((userId) => ({ userId, coins })) : [];
}

// A new version is only of your own live entry, of the same kind.
function follows(entries: Entry[], rule: Collection, actor: Actor, fields: Entry['fields'], replaces: string): Pick<Entry, 'version' | 'replaces'> {
  const before = entries.find((e) => e.id === replaces);
  if (!rule.versions || before?.by !== actor.id || before.status !== rule.versions.live) throw new RuleError('a new version is of something of yours that is published');
  if (before.fields.kind !== fields.kind) throw new RuleError('a new version keeps its kind');
  return { version: (before.version ?? 1) + 1, replaces };
}

function supersede(entries: Entry[], rule: Collection, entry: Entry): void {
  const { versions } = rule;
  const before = entries.find((e) => e.id === entry.replaces);
  if (versions && before?.status === versions.live && entry.status === versions.live) before.status = versions.old;
}

export function add(entries: Entry[], rule: Collection, actor: Actor, given: Record<string, unknown>, { id, now, replaces }: { id: string; now: number; replaces?: string }): Entry[] {
  if (rule.create === 'staff' && !actor.staff) throw new RuleError('only staff can add these');
  if (entries.filter((e) => e.by === actor.id && dayOf(e.at) === dayOf(now)).length >= rule.perDay) throw new RuleError('that is enough for today');
  const fields: Entry['fields'] = {};
  for (const f of rule.fields) fields[f.name] = read(given[f.name], f, actor);
  const missing = rule.fields.find((f) => f.when && fields[f.when.field] === f.when.is && !fields[f.name]);
  if (missing) throw new RuleError(`${must(missing.title[0])} is needed`);
  checkFile(rule, fields);
  const entry = { id, by: actor.id, byName: actor.name, at: now, status: rule.start, fields, joined: {}, ...(replaces ? follows(entries, rule, actor, fields, replaces) : {}) };
  // The oldest go first when a collection is full.
  return [...entries, entry].slice(-rules.keep);
}

const who: Record<Move['by'], (e: Entry, a: Actor) => boolean> = {
  anyone: () => true,
  other: (e, a) => e.by !== a.id,
  owner: (e, a) => e.by === a.id,
  // Nobody settles their own entry, staff included.
  staff: (e, a) => a.staff && e.by !== a.id,
  target: (e, a) => e.fields.to === a.name,
  claimer: (e, a) => (e.joined.claim ?? []).includes(a.id),
};

// The mark a character leaves for its person, so that one household never counts twice.
const lent = (userId: string) => 'pet:' + userId;

const done = (e: Entry, a: Actor, name: string, move: Move, rule: Collection) =>
  Object.entries(rule.moves).some(([other, m]) => (other === name || (move.group !== undefined && m.group === move.group)) && (e.joined[other] ?? []).some((id) => id === a.id || id === lent(a.id)));

const may = (e: Entry, a: Actor, name: string, rule: Collection): boolean => {
  const move = must(rule.moves[name]);
  return move.from.includes(e.status) && who[move.by](e, a) && !(move.once && done(e, a, name, move, rule));
};

/** What must be brought from beyond the town to start one of these. */
export const findsFor = (rule: Collection, given: Record<string, unknown>): Record<string, number> =>
  (rule.works ? rule.works.finds[String(given[rule.works.field])] ?? {} : {});

const carried = (pet: Pet, item: string): number => pet.life?.finds?.[item] ?? 0;

// Takes one kind of find, from one character after another.
function takeItem(pets: Pet[], item: string, count: number): Pet[] {
  if (pets.reduce((sum, pet) => sum + carried(pet, item), 0) < count) throw new RuleError(`this needs ${count} ${item} from beyond the town`);
  const used: Pet[] = [];
  let left = count;
  for (const pet of pets) {
    const take = Math.min(left, carried(pet, item));
    if (!take) continue;
    pet.life = { ...pet.life, finds: { ...pet.life?.finds, [item]: carried(pet, item) - take } };
    used.push(pet);
    left -= take;
  }
  return used;
}

/** Takes those finds from one person's characters. Returns the ones it took from. */
export function takeFinds(pets: Pet[], needed: Record<string, number>): Pet[] {
  const used = ([] as Pet[]).concat(...Object.entries(needed).map(([item, count]) => takeItem(pets, item, count)));
  return used.filter((pet, i) => used.indexOf(pet) === i);
}

function build(e: Entry, rule: Collection, now: number): void {
  if (rule.works) e.readyAt = now + must(rule.works.hours[String(e.fields[rule.works.field])]) * HOUR;
}

function settle(e: Entry, name: string, move: Move, rule: Collection, now: number): void {
  const { passes, agree } = move;
  const count = (key: string) => (e.joined[key] ?? []).length;
  if (passes && count(name) >= passes.count && count(name) > (passes.against ? count(passes.against) : 0)) {
    e.status = passes.to;
    build(e, rule, now);
  }
  if (agree) {
    const said = Object.values({ ...e.results });
    // Enough separate people must send the same answer.
    if (said.some((one) => said.filter((other) => other === one).length >= agree.count)) e.status = agree.to;
  }
  if (move.clears) e.joined[move.clears] = [];
}

export function act(entries: Entry[], rule: Collection, actor: Actor, { id, name, now = 0 }: { id: string; name: string; now?: number }, given?: unknown): Entry[] {
  const entry = entries.find((e) => e.id === id);
  const move = pick(rule.moves, name, 'action');
  if (!entry || !visible(entry, rule, actor)) throw new RuleError('no such entry');
  if (!may(entry, actor, name, rule)) throw new RuleError('that is not yours to do now');
  if (move.takes) entry.results = { ...entry.results, [actor.id]: words(given, { name: move.takes, type: 'long', title: move.title, max: 1000 }, actor) };
  entry.joined[name] = [...(entry.joined[name] ?? []), actor.id];
  entry.status = move.to ?? entry.status;
  settle(entry, name, move, rule, now);
  supersede(entries, rule, entry);
  return entries;
}

const sees: Record<Collection['visible'], (e: Entry, a: Actor) => boolean> = {
  all: (e) => e.status !== 'removed',
  approved: (e, a) => a.staff || e.by === a.id || rules.publicStatuses.includes(e.status),
  own: (e, a) => a.staff || e.by === a.id,
  shared: (e, a) => e.by === a.id || (e.status === 'kept' && (e.fields.share === 'everyone' || (e.fields.share === 'one' && e.fields.with === a.name))),
  parties: (e, a) => e.by === a.id || e.fields.to === a.name,
};
const visible = (e: Entry, rule: Collection, actor: Actor): boolean => sees[rule.visible](e, actor);

// Until it is up, a build that has had its help shows as finishing.
const progress = (e: Entry, now: number): { status: string; readyAt?: number } =>
  (e.readyAt !== undefined && e.readyAt > now && e.status !== 'removed' ? { status: 'finishing', readyAt: e.readyAt } : { status: e.status });

function seen(e: Entry, rule: Collection, actor: Actor, now: number): Seen {
  const counts: Record<string, number> = {};
  for (const [name, users] of Object.entries(e.joined)) counts[name] = users.length;
  const agreed = rule.moves.result && e.status === rule.moves.result.agree?.to;
  return {
    id: e.id, byName: e.byName, mine: e.by === actor.id, at: e.at, fields: e.fields, counts, ...progress(e, now), ...(e.version ? { version: e.version } : {}),
    moves: Object.keys(rule.moves).filter((name) => may(e, actor, name, rule)),
    ...(agreed && (e.by === actor.id) ? { result: Object.values(e.results ?? {})[0] } : {}),
  };
}

/** What was given, by kind: how many wait for a check, how many passed, and the coins those earned. */
export interface Tally { kind: string; waiting: number; verified: number; coins: number }
export function contributed(entries: Entry[]): Tally[] {
  const most = must(collection('contributions').moves.verify?.pays).most;
  const kinds = entries.map((e) => String(e.fields.kind)).filter((kind, i, all) => all.indexOf(kind) === i);
  return kinds.map((kind) => {
    const of = entries.filter((e) => e.fields.kind === kind), passed = of.filter((e) => e.status === 'verified');
    return { kind, waiting: of.filter((e) => e.status === 'unverified').length, verified: passed.length, coins: passed.reduce((sum, e) => sum + Math.min(most, Number(e.fields.amount)), 0) };
  });
}

/** Newest first, optionally only those mentioning some words. */
export function look(entries: Entry[], rule: Collection, actor: Actor, search = '', now = 0): Seen[] {
  const wanted = search.trim().toLowerCase();
  return entries.filter((e) => visible(e, rule, actor) && (!wanted || Object.values(e.fields).join(' ').toLowerCase().includes(wanted)))
    .reverse().slice(0, 50).map((e) => seen(e, rule, actor, now));
}

/** Verified amounts added up, only for people who asked to be shown. */
export function board(entries: Entry[], rule: Collection): { name: string; total: number; badge?: string }[] {
  const { board: by } = rule;
  if (!by) return [];
  const totals: Record<string, number> = {}, hidden: Record<string, boolean> = {};
  // The latest choice about being shown wins.
  for (const e of entries) hidden[e.byName] = e.fields[by.show] !== 'yes';
  for (const e of entries) if (e.status === by.status) totals[e.byName] = (totals[e.byName] ?? 0) + Number(e.fields[by.amount]);
  return Object.keys(totals).filter((name) => !hidden[name]).map((name) => ({ name, total: must(totals[name]), ...badge(by.badges, must(totals[name])) })).sort((a, b) => b.total - a.total).slice(0, 20);
}

// Badges are listed highest first.
function badge(badges: { name: string; from: number }[] | undefined, total: number): { badge?: string } {
  const found = badges?.find((b) => total >= b.from);
  return found ? { badge: found.name } : {};
}

/** Everything of one person's, for their own copy of their data. */
export const theirs = (entries: Entry[], userId: string): Entry[] => entries.filter((e) => e.by === userId);

/** Removes what they wrote and their part in what others wrote. */
export function forget(entries: Entry[], userId: string): Entry[] {
  return entries.filter((e) => e.by !== userId).map((e) => {
    const joined: Entry['joined'] = {}, results: Record<string, string> = {};
    for (const [name, users] of Object.entries(e.joined)) joined[name] = users.filter((u) => u !== userId && u !== lent(userId));
    for (const [user, said] of Object.entries(e.results ?? {})) if (user !== userId) results[user] = said;
    return { ...e, joined, results };
  });
}

const free = (pet: Pet, lend: NonNullable<Collection['lend']>, now: number) =>
  pet.settings.builds === true && pet.doing === lend.while && pet.lentOn !== dayOf(now) && pet.needs.energy >= lend.least;

/** A character lends a hand to one unfinished build of someone else’s, once a day at most. Returns its entry. */
export function lendHand(entries: Entry[], rule: Collection, pet: Pet, now: number): Entry | undefined {
  const { lend } = rule;
  if (!lend || !free(pet, lend, now)) return undefined;
  const move = must(rule.moves[lend.move]);
  const ours = pet.guardians.map((g) => g.userId);
  const theirs = (id: string) => ours.some((userId) => id === userId || id === lent(userId));
  const entry = entries.find((e) => move.from.includes(e.status) && ![e.by, ...(e.joined[lend.move] ?? [])].some(theirs));
  if (!entry) return undefined;
  entry.joined[lend.move] = [...(entry.joined[lend.move] ?? []), lent(must(pet.guardians[0]).userId)];
  settle(entry, lend.move, move, rule, now);
  pet.lentOn = dayOf(now);
  pet.needs = { ...pet.needs, energy: pet.needs.energy - lend.energy };
  return entry;
}
