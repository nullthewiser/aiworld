// Contact between players: friends, visits, gestures and meetings.
import * as game from '../../../packages/domain/src/index.ts';
import { BOARD, isGuardian, load, petIdsOf, petWrite, relation, score, userId, view, type Call } from './store.ts';

type In<K extends keyof game.Rpc> = Partial<game.Rpc[K]['in']>;
type Out<K extends keyof game.Rpc> = game.Rpc[K]['out'];

export function get(call: Call, req: In<'pet_get'>): Out<'pet_get'> {
  const { pet } = load(call, req.petId);
  if (!game.canSee(pet, call.userId, relation(call, pet, call.userId))) throw Error('no such pet');
  const shown = view(pet, call);
  if (!isGuardian(pet, call.userId)) return shown;
  const others = petIdsOf(call, call.userId).filter((id) => id !== pet.id).map((id) => view(load(call, id).pet, call));
  return { ...shown, nearby: others.map((other) => ({ name: other.name, at: other.at })) };
}

export function petsOf(call: Call, req: In<'pets_of'>): Out<'pets_of'> {
  const owner = userId(call, req.username);
  const pets = petIdsOf(call, owner).map((id) => load(call, id).pet);
  return { pets: pets.filter((p) => game.canSee(p, call.userId, relation(call, p, call.userId))).map((p) => view(p, call)) };
}

export function visit(call: Call, req: In<'pet_visit'>): Out<'pet_visit'> {
  const { pet, version } = load(call, req.petId);
  const counted = game.visit(pet, call.userId, call.now, relation(call, pet, call.userId));
  if (counted) {
    call.nk.storageWrite([petWrite(pet, version)]);
    score(call, 1);
  }
  return { counted, pet: view(pet, call) };
}

export function gesture(call: Call, req: In<'pet_gesture'>): Out<'pet_gesture'> {
  const { pet, version } = load(call, req.petId);
  const counted = game.gesture(pet, call.userId, String(req.gesture), call.now, relation(call, pet, call.userId));
  if (counted) call.nk.storageWrite([petWrite(pet, version)]);
  return { counted };
}

export function meet(call: Call, req: In<'pet_meet'>): Out<'pet_meet'> {
  const a = load(call, req.petId), b = load(call, req.otherPetId);
  if (!isGuardian(a.pet, call.userId)) throw Error('you are not a guardian');
  const blocked = a.pet.guardians.some((g) => relation(call, b.pet, g.userId).blocked);
  const friend = !blocked && relation(call, b.pet, call.userId).friend;
  const counted = game.meet(a.pet, b.pet, call.now, { friend, blocked });
  if (counted) call.nk.storageWrite([petWrite(a.pet, a.version), petWrite(b.pet, b.version)]);
  return { counted };
}

export function addFriend(call: Call, req: In<'friend_add'>): Out<'friend_add'> {
  if (userId(call, req.username) === call.userId) throw Error('that is you');
  call.nk.friendsAdd(call.userId, call.username, [], [String(req.username)], {});
  return {};
}

export function blockFriend(call: Call, req: In<'friend_block'>): Out<'friend_block'> {
  call.nk.friendsBlock(call.userId, call.username, [userId(call, req.username)], []);
  return {};
}

export function removeFriend(call: Call, req: In<'friend_remove'>): Out<'friend_remove'> {
  call.nk.friendsDelete(call.userId, call.username, [userId(call, req.username)], []);
  return {};
}

export function setPrefs(call: Call, req: In<'prefs_set'>): Out<'prefs_set'> {
  const leaderboard = req.leaderboard === true;
  call.nk.storageWrite([{ collection: 'prefs', key: 'privacy', userId: call.userId, value: { leaderboard }, permissionRead: 1, permissionWrite: 0 }]);
  if (!leaderboard) call.nk.leaderboardRecordDelete(BOARD, call.userId);
  return { leaderboard };
}
