// Everything one player's screens need, in a single round trip.
import type * as game from '../../../packages/domain/src/index.ts';
import { BOARD, friendsOf, load, optedIn, petIdsOf, view, type Call } from './store.ts';

const invitesFor = ({ nk, userId }: Call): game.InviteView[] =>
  (nk.storageList(userId, 'invites', 20).objects ?? []).map((o) => o.value as unknown as game.InviteView);

const board = ({ nk }: Call): game.ScoreView[] =>
  (nk.leaderboardRecordsList(BOARD, undefined, 10).records ?? []).map((r) => ({ username: r.username, score: r.score }));

export function me(call: Call): game.Me {
  const { nk, userId, username } = call;
  return {
    userId,
    username,
    coins: nk.accountGetId(userId).wallet.coins ?? 0,
    leaderboard: optedIn(nk, userId),
    pets: petIdsOf(call, userId).map((id) => view(load(call, id).pet, call)),
    invites: invitesFor(call),
    friends: friendsOf(call, userId).map((f) => ({ userId: f.user?.userId ?? '', username: f.user?.username ?? '', state: f.state ?? 0 })),
    board: board(call),
  };
}
