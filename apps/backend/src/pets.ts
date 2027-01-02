// What a guardian does with their own pet.
import * as game from '../../../packages/domain/src/index.ts';
import { lend, townRules } from './commons.ts';
import { announce } from './world.ts';
import { tell } from './connect.ts';
import { link, load, petIdsOf, petWrite, score, view, type Call, SYSTEM, TOWN_VISITS } from './store.ts';

type In<K extends keyof game.Rpc> = Partial<game.Rpc[K]['in']>;
type Out<K extends keyof game.Rpc> = game.Rpc[K]['out'];

export function create(call: Call, req: In<'pet_create'>): Out<'pet_create'> {
  if (petIdsOf(call, call.userId).length >= 3) throw Error('at most three pets');
  const pet = game.createPet(call.nk.uuidv4(), req.name ?? '', call.userId, call.now, req.design ?? {});
  game.record(pet, 'born', call.now);
  call.nk.storageWrite([petWrite(pet, '*'), link(call.userId, pet.id)]);
  return view(pet, call);
}

export function care(call: Call, req: In<'pet_care'>): Out<'pet_care'> {
  const { pet, version } = load(call, req.petId);
  const result = game.care(pet, call.userId, String(req.action), call.now);
  const wallet = result.coins ? [{ userId: call.userId, changeset: { coins: result.coins }, metadata: { reason: 'daily visit' } }] : null;
  call.nk.multiUpdate(null, [petWrite(pet, version)], null, wallet, true);
  score(call, result.points);
  return { ...result, pet: view(pet, call) };
}

export function work(call: Call, req: In<'pet_work'>): Out<'pet_work'> {
  const { pet, version } = load(call, req.petId);
  const pay = game.work(pet, call.userId, String(req.job), call.now);
  call.nk.storageWrite([petWrite(pet, version)]);
  return { pay, pet: view(pet, call) };
}

// A rough count is enough to wear the ground, so the last write wins rather than turning a player away.
function trodden({ nk }: Call, before: game.Pet['visits'], after: game.Pet['visits']): nkruntime.StorageWriteRequest[] {
  const counted = nk.storageRead([TOWN_VISITS])[0]?.value;
  const value = game.treadTown(counted ?? {}, before, after);
  return value ? [{ ...TOWN_VISITS, value, permissionRead: 0, permissionWrite: 0 }] : [];
}

export function live(call: Call, req: In<'pet_live'>): Out<'pet_live'> {
  const { pet, version } = load(call, req.petId);
  const instead = req.instead === true;
  const { visits } = pet;
  if (instead && pet.activity && call.now < Number(pet.busyUntil)) game.stopDoing(pet, call.userId, call.now);
  game.liveOn(pet, call.userId, String(req.doing), call.now, { way: typeof req.by === 'string' ? req.by : 'walk', voted: townRules(call) });
  // Only their own loop counts as use; being asked by a person does not.
  if (!instead) game.tally(pet, req.used, call.now);
  // Only what it chose itself: being sent somewhere does not make it lend a hand.
  const lent = instead ? [] : lend(call, pet);
  call.nk.storageWrite([...lent, ...trodden(call, visits, pet.visits), petWrite(pet, version)]);
  announce(call, pet);
  tell(call, pet);
  return view(pet, call);
}

export function stop(call: Call, req: In<'pet_stop'>): Out<'pet_stop'> {
  const { pet, version } = load(call, req.petId);
  const { visits } = pet;
  game.stopDoing(pet, call.userId, call.now);
  call.nk.storageWrite([...trodden(call, visits, pet.visits), petWrite(pet, version)]);
  return view(pet, call);
}

// Everyone shares the seats; two taking the last one at once means the second is asked to try again.
function seatWrite({ nk, now }: Call, place: game.Lesson): nkruntime.StorageWriteRequest {
  const at = { collection: 'seats', key: place, userId: SYSTEM };
  const found = nk.storageRead([at])[0];
  const seats = game.takeSeat(place, found?.value as game.Seats | undefined, now);
  return { ...at, value: seats, version: found?.version ?? '*', permissionRead: 0, permissionWrite: 0 };
}

export function attend(call: Call, req: In<'pet_attend'>): Out<'pet_attend'> {
  const { pet, version } = load(call, req.petId);
  game.attend(pet, call.userId, String(req.place), Number(req.offsetMinutes), call.now);
  call.nk.storageWrite([petWrite(pet, version), seatWrite(call, req.place as game.Lesson)]);
  return view(pet, call);
}

export function decide(call: Call, req: In<'pet_decide'>): Out<'pet_decide'> {
  const { pet, version } = load(call, req.petId);
  game.decide(pet, call.userId, String(req.what), req.value, call.now);
  // Some abilities reach the other characters the same person looks after.
  const household = req.what === 'ability' ? petIdsOf(call, call.userId).filter((id) => id !== pet.id).map((id) => load(call, id)) : [];
  const reached = game.reach(pet, req.value, household.map((other) => other.pet), call.now);
  const theirs = household.filter((other) => reached.includes(other.pet)).map((other) => petWrite(other.pet, other.version));
  call.nk.storageWrite([petWrite(pet, version), ...theirs]);
  return view(pet, call);
}

export function befriend(call: Call, req: In<'pet_befriend'>): Out<'pet_befriend'> {
  const { pet, version } = load(call, req.petId);
  const result = game.befriend(pet, call.userId, call.now);
  call.nk.storageWrite([petWrite(pet, version)]);
  return { ...result, pet: view(pet, call) };
}

export function breed(call: Call, req: In<'pet_breed'>): Out<'pet_breed'> {
  if (petIdsOf(call, call.userId).length >= 3) throw Error('at most three pets');
  const a = load(call, req.petId), b = load(call, req.otherPetId);
  const id = call.nk.uuidv4();
  const design = game.breed(a.pet, b.pet, call.userId, id, call.now);
  const young = game.createPet(id, req.name ?? '', call.userId, call.now, design);
  young.parents = [a.pet.id, b.pet.id];
  game.record(young, 'born', call.now);
  game.record(a.pet, 'young', call.now, young.name);
  game.record(b.pet, 'young', call.now, young.name);
  call.nk.storageWrite([petWrite(a.pet, a.version), petWrite(b.pet, b.version), petWrite(young, '*'), link(call.userId, young.id)]);
  return view(young, call);
}

export function mind(call: Call, req: In<'pet_mind'>): Out<'pet_mind'> {
  const { pet, version } = load(call, req.petId);
  game.setPace(pet, call.userId, req);
  call.nk.storageWrite([petWrite(pet, version)]);
  return view(pet, call);
}

export function buy(call: Call, req: In<'shop_buy'>): Out<'shop_buy'> {
  const { pet, version } = load(call, req.petId);
  const price = game.buy(pet, call.userId, String(req.item), req.from === 'purse' ? 'purse' : 'wallet', call.now);
  // All or nothing: if the wallet cannot cover it, the pet is not changed either.
  const wallet = price ? [{ userId: call.userId, changeset: { coins: -price }, metadata: { item: String(req.item) } }] : null;
  call.nk.multiUpdate(null, [petWrite(pet, version)], null, wallet, true);
  return { price, pet: view(pet, call) };
}

export function setting(call: Call, req: In<'pet_setting'>): Out<'pet_setting'> {
  const { pet, version } = load(call, req.petId);
  const applied = game.setSetting(pet, call.userId, String(req.key), req.value);
  call.nk.storageWrite([petWrite(pet, version)]);
  return { applied, settings: pet.settings };
}
