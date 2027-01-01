// Nakama runtime module: the only thing allowed to change game state.
import * as game from '../../../packages/domain/src/index';

const SYSTEM = '00000000-0000-0000-0000-000000000000';
const BOARD = 'care_points';

function input(ctx: nkruntime.Context, payload: string): any {
  if (!ctx.userId) throw Error('sign in first');
  return payload ? JSON.parse(payload) : {};
}
function load(nk: nkruntime.Nakama, petId: unknown): { pet: game.Pet; version: string } {
  if (typeof petId !== 'string' || !petId) throw Error('petId is required');
  const found = nk.storageRead([{ collection: 'pets', key: petId, userId: SYSTEM }]);
  if (!found.length) throw Error('no such pet');
  return { pet: found[0].value as game.Pet, version: found[0].version };
}
// The version check makes two guardians acting at once safe: the second write fails and retries.
const petWrite = (pet: game.Pet, version: string): nkruntime.StorageWriteRequest =>
  ({ collection: 'pets', key: pet.id, userId: SYSTEM, value: pet as any, version, permissionRead: 0, permissionWrite: 0 });
const link = (userId: string, petId: string): nkruntime.StorageWriteRequest =>
  ({ collection: 'links', key: petId, userId, value: { petId }, permissionRead: 1, permissionWrite: 0 });

// Nakama's friend list is the source of truth for friends (state 0) and blocks (state 3).
function listed(nk: nkruntime.Nakama, userId: string, other: string, state: number): boolean {
  let cursor: string | undefined;
  do {
    const page = nk.friendsList(userId, 100, state, cursor);
    if ((page.friends || []).some((f) => f.user!.userId === other)) return true;
    cursor = page.cursor;
  } while (cursor);
  return false;
}
function relation(nk: nkruntime.Nakama, pet: game.Pet, other: string): game.Relation {
  const blocked = pet.guardians.some((g) => listed(nk, g.userId, other, 3) || listed(nk, other, g.userId, 3));
  return { blocked, friend: !blocked && pet.guardians.some((g) => listed(nk, g.userId, other, 0)) };
}

function view(pet: game.Pet, userId: string) {
  const now = Date.now();
  game.advance(pet, now);
  const mine = pet.guardians.some((g) => g.userId === userId);
  const shared = { id: pet.id, name: pet.name, kind: pet.kind, species: pet.species, color: pet.color, stage: game.stage(pet, now), ageDays: game.ageDays(pet, now),
    temperament: game.temperament(pet), retired: game.retired(pet, now), achievements: pet.achievements };
  if (!mine) return shared;
  return { ...shared, settings: pet.settings, proposals: pet.proposals, environment: pet.environment, needs: pet.needs, purse: pet.purse, arrangement: pet.arrangement,
    parentFactor: game.parentFactor(pet, now), guardians: pet.guardians.map((g) => ({ userId: g.userId, share: g.share })) };
}
const score = (nk: nkruntime.Nakama, ctx: nkruntime.Context, points: number) => {
  if (points <= 0) return;
  // Appearing on the leaderboard is opt-in.
  const prefs = nk.storageRead([{ collection: 'prefs', key: 'privacy', userId: ctx.userId! }]);
  if (prefs.length && prefs[0].value.leaderboard === true) nk.leaderboardRecordWrite(BOARD, ctx.userId!, ctx.username!, points);
};

function petCreate(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const { name, design } = input(ctx, payload);
  if ((nk.storageList(ctx.userId!, 'links', 10).objects || []).length >= 3) throw Error('at most three pets');
  const pet = game.createPet(nk.uuidv4(), String(name || ''), ctx.userId!, Date.now(), design || {});
  nk.storageWrite([petWrite(pet, '*'), link(ctx.userId!, pet.id)]);
  return JSON.stringify(view(pet, ctx.userId!));
}
function petGet(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const { pet } = load(nk, input(ctx, payload).petId);
  if (!game.canSee(pet, ctx.userId!, relation(nk, pet, ctx.userId!))) throw Error('no such pet');
  return JSON.stringify(view(pet, ctx.userId!));
}
function petCare(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const req = input(ctx, payload);
  const { pet, version } = load(nk, req.petId);
  const result = game.care(pet, ctx.userId!, String(req.action), Date.now());
  nk.multiUpdate(null, [petWrite(pet, version)], null,
    result.coins ? [{ userId: ctx.userId!, changeset: { coins: result.coins }, metadata: { reason: 'daily visit' } }] : null, true);
  score(nk, ctx, result.points);
  return JSON.stringify({ ...result, pet: view(pet, ctx.userId!) });
}
function petVisit(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const { pet, version } = load(nk, input(ctx, payload).petId);
  const counted = game.visit(pet, ctx.userId!, Date.now(), relation(nk, pet, ctx.userId!));
  if (counted) { nk.storageWrite([petWrite(pet, version)]); score(nk, ctx, 1); }
  return JSON.stringify({ counted, pet: view(pet, ctx.userId!) });
}
function petInvite(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const req = input(ctx, payload);
  const { pet, version } = load(nk, req.petId);
  if (!nk.usersGetId([String(req.userId)]).length) throw Error('no such user');
  const r = relation(nk, pet, String(req.userId));
  if (!r.friend) throw Error('add each other as friends first');
  game.invite(pet, ctx.userId!, req.userId, Number(req.share), req.arrangement);
  nk.storageWrite([petWrite(pet, version)]);
  return '{}';
}
function petAccept(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const { pet, version } = load(nk, input(ctx, payload).petId);
  if (relation(nk, pet, ctx.userId!).blocked) throw Error('no invitation');
  game.accept(pet, ctx.userId!, Date.now());
  nk.storageWrite([petWrite(pet, version), link(ctx.userId!, pet.id)]);
  return JSON.stringify(view(pet, ctx.userId!));
}
function petLeave(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const { pet, version } = load(nk, input(ctx, payload).petId);
  game.leave(pet, ctx.userId!);
  nk.multiUpdate(null, [petWrite(pet, version)], [{ collection: 'links', key: pet.id, userId: ctx.userId! }], null);
  return '{}';
}
function petWork(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const req = input(ctx, payload);
  const { pet, version } = load(nk, req.petId);
  const pay = game.work(pet, ctx.userId!, String(req.job), Date.now());
  nk.storageWrite([petWrite(pet, version)]);
  return JSON.stringify({ pay, pet: view(pet, ctx.userId!) });
}
function shopBuy(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const req = input(ctx, payload);
  const { pet, version } = load(nk, req.petId);
  const price = game.buy(pet, ctx.userId!, String(req.item), req.from === 'purse' ? 'purse' : 'wallet', Date.now());
  // All or nothing: if the wallet cannot cover it, the pet is not changed either.
  nk.multiUpdate(null, [petWrite(pet, version)], null,
    price ? [{ userId: ctx.userId!, changeset: { coins: -price }, metadata: { item: req.item } }] : null, true);
  return JSON.stringify({ price, pet: view(pet, ctx.userId!) });
}

function petSetting(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const req = input(ctx, payload);
  const { pet, version } = load(nk, req.petId);
  const applied = game.setSetting(pet, ctx.userId!, String(req.key), req.value);
  nk.storageWrite([petWrite(pet, version)]);
  return JSON.stringify({ applied, settings: pet.settings });
}
function petGesture(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const req = input(ctx, payload);
  const { pet, version } = load(nk, req.petId);
  const counted = game.gesture(pet, ctx.userId!, String(req.gesture), Date.now(), relation(nk, pet, ctx.userId!));
  if (counted) nk.storageWrite([petWrite(pet, version)]);
  return JSON.stringify({ counted });
}
function petMeet(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const req = input(ctx, payload);
  const a = load(nk, req.petId), b = load(nk, req.otherPetId);
  if (!a.pet.guardians.some((g) => g.userId === ctx.userId)) throw Error('you are not a guardian');
  const blocked = a.pet.guardians.some((g) => relation(nk, b.pet, g.userId).blocked);
  const friend = !blocked && relation(nk, b.pet, ctx.userId!).friend;
  const counted = game.meet(a.pet, b.pet, Date.now(), { friend, blocked });
  if (counted) nk.storageWrite([petWrite(a.pet, a.version), petWrite(b.pet, b.version)]);
  return JSON.stringify({ counted });
}
function prefsSet(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  const leaderboard = input(ctx, payload).leaderboard === true;
  nk.storageWrite([{ collection: 'prefs', key: 'privacy', userId: ctx.userId!, value: { leaderboard }, permissionRead: 1, permissionWrite: 0 }]);
  if (!leaderboard) nk.leaderboardRecordDelete(BOARD, ctx.userId!);
  return JSON.stringify({ leaderboard });
}
// Nakama's open chat would bypass the consent rules, so it stays off until moderated.
function noChat(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, envelope: nkruntime.Envelope): nkruntime.Envelope | void {
  return;
}

// Custom sign-in is only for the gateway: the identity server must confirm the token.
function beforeCustom(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, data: nkruntime.AuthenticateCustomRequest): nkruntime.AuthenticateCustomRequest {
  const url = ctx.env['IDENTITY_USERINFO'];
  const token = data.account && data.account.vars ? data.account.vars['token'] : '';
  if (!url || !token) throw Error('sign in through the gateway');
  const res = nk.httpRequest(url, 'get', { Authorization: 'Bearer ' + token });
  if (res.code !== 200) throw Error('sign-in was not accepted');
  const sub = String(JSON.parse(res.body).sub || '');
  if (!/^[a-z]+:[^\s]{1,100}$/.test(sub)) throw Error('sign-in was not accepted');
  data.account!.id = sub;
  data.account!.vars = {}; // keep the token out of the Nakama session
  data.username = undefined;
  return data;
}

// New accounts get starting coins, once.
function afterAuth(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, out: nkruntime.Session) {
  if (out.created) nk.walletUpdate(ctx.userId!, { coins: game.game.startingCoins }, { reason: 'welcome' }, true);
}

function InitModule(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, initializer: nkruntime.Initializer) {
  nk.leaderboardCreate(BOARD, true, 'descending' as nkruntime.SortOrder, 'increment' as nkruntime.Operator);
  initializer.registerRpc('pet_create', petCreate);
  initializer.registerRpc('pet_get', petGet);
  initializer.registerRpc('pet_care', petCare);
  initializer.registerRpc('pet_visit', petVisit);
  initializer.registerRpc('pet_invite', petInvite);
  initializer.registerRpc('pet_accept', petAccept);
  initializer.registerRpc('pet_leave', petLeave);
  initializer.registerRpc('pet_work', petWork);
  initializer.registerRpc('shop_buy', shopBuy);
  initializer.registerRpc('pet_setting', petSetting);
  initializer.registerRpc('pet_gesture', petGesture);
  initializer.registerRpc('pet_meet', petMeet);
  initializer.registerRpc('prefs_set', prefsSet);
  initializer.registerRtBefore('ChannelJoin', noChat);
  initializer.registerBeforeAuthenticateCustom(beforeCustom);
  initializer.registerAfterAuthenticateCustom(afterAuth);
  initializer.registerAfterAuthenticateDevice(afterAuth);
  initializer.registerAfterAuthenticateGoogle(afterAuth);
  initializer.registerAfterAuthenticateApple(afterAuth);
  initializer.registerAfterAuthenticateFacebook(afterAuth);
  initializer.registerAfterAuthenticateSteam(afterAuth);
}

// Keeps the bundler from removing the entry point Nakama looks for.
!InitModule && (InitModule as any).bind(null);
