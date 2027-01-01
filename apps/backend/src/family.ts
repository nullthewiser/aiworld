// Sharing a pet: invitations, accepting and leaving.
import * as game from '../../../packages/domain/src/index.ts';
import { link, load, petWrite, relation, userId, view, type Call } from './store.ts';

type In<K extends keyof game.Rpc> = Partial<game.Rpc[K]['in']>;
type Out<K extends keyof game.Rpc> = game.Rpc[K]['out'];

const inviteKey = (id: string, petId: string) => ({ collection: 'invites', key: petId, userId: id });

export function invite(call: Call, req: In<'pet_invite'>): Out<'pet_invite'> {
  const { pet, version } = load(call, req.petId);
  const guest = userId(call, req.username);
  if (!relation(call, pet, guest).friend) throw Error('add each other as friends first');
  game.invite(pet, call.userId, guest, Number(req.share), req.arrangement ?? 'co-parents');
  const note = { petId: pet.id, petName: pet.name, from: call.username };
  call.nk.storageWrite([petWrite(pet, version), { ...inviteKey(guest, pet.id), value: note, permissionRead: 1, permissionWrite: 0 }]);
  return {};
}

export function accept(call: Call, req: In<'pet_accept'>): Out<'pet_accept'> {
  const { pet, version } = load(call, req.petId);
  if (relation(call, pet, call.userId).blocked) throw Error('no invitation');
  game.accept(pet, call.userId, call.now);
  call.nk.storageWrite([petWrite(pet, version), link(call.userId, pet.id)]);
  call.nk.storageDelete([inviteKey(call.userId, pet.id)]);
  return view(pet, call);
}

export function leave(call: Call, req: In<'pet_leave'>): Out<'pet_leave'> {
  const { pet, version } = load(call, req.petId);
  game.leave(pet, call.userId);
  call.nk.multiUpdate(null, [petWrite(pet, version)], [{ collection: 'links', key: pet.id, userId: call.userId }], null);
  return {};
}
