// Sign-in hooks.
import * as game from '../../../packages/domain/src/index.ts';

// Custom sign-in is only for the gateway: the identity server must confirm the token.
export function confirmToken(ctx: nkruntime.Context, nk: nkruntime.Nakama, data: nkruntime.AuthenticateCustomRequest): nkruntime.AuthenticateCustomRequest {
  const url = ctx.env.IDENTITY_USERINFO;
  const token = data.account?.vars?.token;
  if (!url || !token || !data.account) throw Error('sign in through the gateway');
  const res = nk.httpRequest(url, 'get', { Authorization: 'Bearer ' + token });
  if (res.code !== 200) throw Error('sign-in was not accepted');
  const { sub } = JSON.parse(res.body) as { sub?: unknown };
  if (typeof sub !== 'string' || !/^[a-z]+:[^\s]{1,100}$/.test(sub)) throw Error('sign-in was not accepted');
  data.account.id = sub;
  data.account.vars = {}; // keep the token out of the Nakama session
  delete data.username;
  return data;
}

// New accounts get starting coins, once.
export function welcome(ctx: nkruntime.Context, nk: nkruntime.Nakama, created: boolean | undefined): void {
  if (created && ctx.userId) nk.walletUpdate(ctx.userId, { coins: game.game.startingCoins }, { reason: 'welcome' }, true);
}
