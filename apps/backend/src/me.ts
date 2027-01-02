// Everything one player's screens need, in a single round trip.
import * as game from '../../../packages/domain/src/index.ts';
import * as market from './market.ts';
import { roleOf, sanctionOf, siteOf } from './staff.ts';
import { BOARD, friendsOf, load, optedIn, petIdsOf, TOWN_VISITS, view, type Call } from './store.ts';

const invitesFor = ({ nk, userId }: Call): game.InviteView[] =>
  (nk.storageList(userId, 'invites', 20).objects ?? []).map((o) => o.value as unknown as game.InviteView);

// The top ten, plus your own row when you are further down.
function board({ nk, userId }: Call): game.ScoreView[] {
  const list = nk.leaderboardRecordsList(BOARD, [userId], 10);
  const top = list.records ?? [];
  const records = top.concat((list.ownerRecords ?? []).filter((own) => !top.some((r) => r.ownerId === own.ownerId)));
  const flags = records.length ? nk.storageRead(records.map((r) => ({ collection: 'flags', key: 'script', userId: r.ownerId }))) : [];
  return records.map((r) => ({ username: r.username, score: r.score, scripted: flags.some((f) => f.userId === r.ownerId) }));
}

const wear = ({ nk }: Call) => game.townWear(nk.storageRead([TOWN_VISITS])[0]?.value ?? {});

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
    role: roleOf(call, userId),
    programmatic: call.programmatic,
    suspendedUntil: sanctionOf(call, userId).until,
    site: siteOf(call),
    waiting: market.waiting(call),
    trodden: wear(call),
  };
}
