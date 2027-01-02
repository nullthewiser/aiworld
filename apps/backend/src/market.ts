// Keeps the job market, players' bags and payout accounts. What is allowed is decided in packages/domain; this
// applies each change all at once, so coins and goods are never lost or made.
import * as game from '../../../packages/domain/src/index.ts';
import * as payments from './payments.ts';
import { roleOf } from './staff.ts';
import { SYSTEM, load, petWrite, type Call } from './store.ts';

type Out = game.Rpc['market_do']['out'];
type Req = Partial<game.Rpc['market_do']['in']>;
interface Bag { goods: Record<string, number>; auto: boolean; version: string }

const write = (collection: string, key: string, userId: string, value: object, version?: string): nkruntime.StorageWriteRequest =>
  ({ collection, key, userId, value: value, ...(version === undefined ? {} : { version }), permissionRead: 0, permissionWrite: 0 });
const read = ({ nk }: Call, collection: string, key: string, userId: string) => nk.storageRead([{ collection, key, userId }])[0];

function market(call: Call): { listings: game.Listing[]; version: string } {
  const found = read(call, 'market', 'listings', SYSTEM);
  return found ? { listings: (found.value as unknown as { listings: game.Listing[] }).listings, version: found.version } : { listings: [], version: '*' };
}
function bagOf(call: Call, userId: string): Bag {
  const found = read(call, 'bag', 'goods', userId);
  const value = found?.value as Partial<Bag> | undefined;
  return { goods: value?.goods ?? {}, auto: value?.auto === true, version: found ? found.version : '*' };
}
const bagWrite = (userId: string, { goods, auto, version }: Bag) => write('bag', 'goods', userId, { goods, auto }, version);
const payoutsOf = (call: Call, userId: string) => (read(call, 'payouts', 'stripe', userId)?.value as { account?: string } | undefined)?.account;

const trader = (call: Call): game.Trader =>
  ({ id: call.userId, name: call.username, script: call.programmatic, auto: bagOf(call, call.userId).auto, staff: roleOf(call, call.userId) !== 'player' });

const profileOf = (call: Call, userId: string): game.Profile => ({ ...game.newProfile(), ...(read(call, 'profile', 'work', userId)?.value as Partial<game.Profile> | undefined) });

function shift(bag: Bag, goods: Record<string, number>): void {
  for (const item of Object.keys(goods)) {
    const count = (bag.goods[item] ?? 0) + Number(goods[item]);
    if (count < 0) throw Error('not enough of that in the bag');
    bag.goods[item] = count;
  }
}

// One write for the listings, one for each bag and wallet touched; the server refuses all or none.
function apply(call: Call, changed: game.Changed, version: string): void {
  const bags: Record<string, Bag> = {};
  const coins: Record<string, number> = {};
  for (const t of changed.moved) {
    coins[t.userId] = (coins[t.userId] ?? 0) + t.coins;
    if (!Object.keys(t.goods).length) continue;
    const bag = bags[t.userId] ?? bagOf(call, t.userId);
    shift(bag, t.goods);
    bags[t.userId] = bag;
  }
  const writes = [write('market', 'listings', SYSTEM, { listings: changed.listings }, version), ...Object.keys(bags).map((id) => bagWrite(id, game.must(bags[id])))];
  const wallets = Object.keys(coins).filter((id) => coins[id]).map((userId) => ({ userId, changeset: { coins: game.must(coins[userId]) }, metadata: { market: true } }));
  if (changed.review) {
    const { userId, stars } = changed.review;
    writes.push(write('profile', 'work', userId, game.addReview(profileOf(call, userId), stars)));
  }
  call.nk.multiUpdate(null, writes, null, wallets, true);
}

// Both sides see what the other has earned in reviews before working together.
function withProfiles(call: Call, listings: game.Shown[]): game.Shown[] {
  const known = (name: string) => {
    const found = call.nk.usersGetUsername([name])[0];
    return found ? profileOf(call, found.userId) : undefined;
  };
  return listings.map((l) => ({ ...l, poster: known(l.byName), proposals: l.proposals.map((p) => ({ ...p, profile: known(p.name) })) }));
}
function view(call: Call, url?: string): Out {
  const { goods, auto } = bagOf(call, call.userId);
  const coins = (call.nk.accountGetId(call.userId).wallet as { coins?: number }).coins ?? 0;
  const listings = withProfiles(call, game.marketView(market(call).listings, trader(call)));
  return { listings, bag: goods, coins, auto, profile: profileOf(call, call.userId), money: payments.moneyMode(call), payouts: !!payoutsOf(call, call.userId), ...(url ? { url } : {}) };
}
export const list = (call: Call): game.Rpc['market_list']['out'] => view(call);

const charge = (call: Call, l: game.Listing): payments.Charge =>
  ({ listing: l.id, account: String(payoutsOf(call, String(l.worker?.userId))), cents: l.cents, currency: l.currency, title: l.title });

// The poster is sent to the provider's page; coming back, "paid" asks the provider before anything is released.
function pay(call: Call, req: Req): string {
  const { listings, version } = market(call);
  const listing = listings.find((l) => l.id === req.id && l.by === call.userId && l.status === 'payment');
  if (!listing) throw Error('nothing to pay');
  const made = payments.checkout(call, charge(call, listing));
  listing.session = made.id;
  call.nk.storageWrite([write('market', 'listings', SYSTEM, { listings }, version)]);
  return made.url;
}

function check(call: Call, req: Req, name: string): void {
  const listing = market(call).listings.find((l) => l.id === req.id);
  if (!listing) return;
  if (name === 'paid' && !(listing.session && payments.isPaid(call, listing.session, charge(call, listing)))) throw Error('the payment has not arrived');
  if (name !== 'apply') return;
  if (listing.cents && !payoutsOf(call, call.userId)) throw Error('set up where you are paid first');
  if (req.petId) game.guardianOf(load(call, req.petId).pet, call.userId);
}

const personOnly = (call: Call) => {
  if (call.programmatic) throw Error('only a person can do that');
};

// Moves that are not a step in a listing's life. A text answer is a page to open next.
const own: Record<string, (call: Call, req: Req) => unknown> = {
  post: (call, req) => {
    const { listings, version } = market(call);
    const given = req.fields ?? {};
    if (Number(given.cents) && payments.moneyMode(call) === 'off') throw Error('real money is not set up on this server');
    apply(call, game.postListing(listings, trader(call), given, { id: call.nk.uuidv4(), now: call.now }), version);
  },
  buy: (call, req) => {
    personOnly(call);
    const item = String(req.item);
    const price = game.priceOf(item);
    const bag = bagOf(call, call.userId);
    shift(bag, { [item]: 1 });
    call.nk.multiUpdate(null, [bagWrite(call.userId, bag)], null, [{ userId: call.userId, changeset: { coins: -price }, metadata: { item } }], true);
  },
  use: (call, req) => {
    const item = String(req.item);
    const { pet, version } = load(call, String(req.petId));
    const bag = bagOf(call, call.userId);
    game.useGoods(pet, call.userId, item, call.now);
    shift(bag, { [item]: -1 });
    call.nk.storageWrite([petWrite(pet, version), bagWrite(call.userId, bag)]);
  },
  review: (call, req) => {
    const { listings, version } = market(call);
    apply(call, game.reviewListing(listings, trader(call), String(req.id), req.stars), version);
  },
  profile: (call, req) => {
    personOnly(call);
    call.nk.storageWrite([write('profile', 'work', call.userId, game.describeProfile(profileOf(call, call.userId), req.fields ?? {}))]);
  },
  allow: (call, req) => {
    personOnly(call);
    call.nk.storageWrite([bagWrite(call.userId, { ...bagOf(call, call.userId), auto: req.on === true })]);
  },
  payouts: (call) => {
    personOnly(call);
    const made = payments.onboard(call, payoutsOf(call, call.userId));
    call.nk.storageWrite([write('payouts', 'stripe', call.userId, { account: made.account })]);
    return made.url;
  },
  pay: (call, req) => {
    personOnly(call);
    return pay(call, req);
  },
};

export function change(call: Call, req: Req): Out {
  const name = String(req.move);
  const special = Object.prototype.hasOwnProperty.call(own, name) ? own[name] : undefined;
  if (special) {
    const url = special(call, req);
    return view(call, typeof url === 'string' ? url : undefined);
  }
  check(call, req, name);
  const { listings, version } = market(call);
  apply(call, game.moveListing(listings, trader(call), { id: String(req.id), name }, { petId: req.petId, work: req.work, note: req.note, applicant: req.applicant, text: req.text, now: call.now }), version);
  return view(call);
}

export const exported = (call: Call) => ({ listings: game.theirListings(market(call).listings, call.userId), bag: bagOf(call, call.userId).goods, profile: profileOf(call, call.userId) });

export function erase(call: Call): void {
  const { listings, version } = market(call);
  const left = game.leaveMarket(listings, call.userId);
  apply(call, { listings: left.listings, moved: left.moved }, version);
}

export const waiting = (call: Call): number => game.waitingOn(market(call).listings, call.userId);
