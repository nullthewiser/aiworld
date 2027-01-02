// Nakama runtime module: the only thing allowed to change game state.
// Nakama finds functions by name, so each one is a top-level declaration registered directly in InitModule.
import * as commons from './commons.ts';
import * as market from './market.ts';
import * as account from './account.ts';
import * as admin from './admin.ts';
import * as connect from './connect.ts';
import * as ai from './ai.ts';
import * as edge from './edge.ts';
import * as family from './family.ts';
import * as pets from './pets.ts';
import * as social from './social.ts';
import { confirmToken, welcome } from './auth.ts';
import { handle } from './handle.ts';
import { me } from './me.ts';
import { BOARD } from './store.ts';

function rpcMe(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('me', { ctx, logger, nk }, payload, me);
}
function rpcPetCreate(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_create', { ctx, logger, nk }, payload, pets.create);
}
function rpcPetGet(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_get', { ctx, logger, nk }, payload, social.get);
}
function rpcPetCare(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_care', { ctx, logger, nk }, payload, pets.care);
}
function rpcPetVisit(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_visit', { ctx, logger, nk }, payload, social.visit);
}
function rpcPetInvite(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_invite', { ctx, logger, nk }, payload, family.invite);
}
function rpcPetAccept(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_accept', { ctx, logger, nk }, payload, family.accept);
}
function rpcPetLeave(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_leave', { ctx, logger, nk }, payload, family.leave);
}
function rpcPetWork(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_work', { ctx, logger, nk }, payload, pets.work);
}
function rpcPetLive(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_live', { ctx, logger, nk }, payload, pets.live);
}
function rpcPetStop(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_stop', { ctx, logger, nk }, payload, pets.stop);
}
function rpcChatConnect(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('chat_connect', { ctx, logger, nk }, payload, connect.connect);
}
function rpcPetDecide(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_decide', { ctx, logger, nk }, payload, pets.decide);
}
function rpcCommonsList(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('commons_list', { ctx, logger, nk }, payload, commons.list);
}
function rpcCommonsDo(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('commons_do', { ctx, logger, nk }, payload, commons.change);
}
function rpcPetAttend(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_attend', { ctx, logger, nk }, payload, pets.attend);
}
function rpcPetBefriend(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_befriend', { ctx, logger, nk }, payload, pets.befriend);
}
function rpcPetBreed(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_breed', { ctx, logger, nk }, payload, pets.breed);
}
function rpcPetMind(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_mind', { ctx, logger, nk }, payload, pets.mind);
}
function rpcAdminEdge(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_edge', { ctx, logger, nk }, payload, edge.status);
}
function rpcAdminEdgeSet(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_edge_set', { ctx, logger, nk }, payload, edge.change);
}
function rpcShopBuy(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('shop_buy', { ctx, logger, nk }, payload, pets.buy);
}
function rpcPetSetting(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_setting', { ctx, logger, nk }, payload, pets.setting);
}
function rpcPetGesture(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_gesture', { ctx, logger, nk }, payload, social.gesture);
}
function rpcPetMeet(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_meet', { ctx, logger, nk }, payload, social.meet);
}
function rpcPetsOf(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pets_of', { ctx, logger, nk }, payload, social.petsOf);
}
function rpcFriendAdd(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('friend_add', { ctx, logger, nk }, payload, social.addFriend);
}
function rpcFriendBlock(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('friend_block', { ctx, logger, nk }, payload, social.blockFriend);
}
function rpcFriendRemove(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('friend_remove', { ctx, logger, nk }, payload, social.removeFriend);
}
function rpcPrefsSet(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('prefs_set', { ctx, logger, nk }, payload, social.setPrefs);
}

function rpcMarketList(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('market_list', { ctx, logger, nk }, payload, market.list);
}
function rpcMarketDo(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('market_do', { ctx, logger, nk }, payload, market.change);
}
function rpcReportPlayer(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('report_player', { ctx, logger, nk }, payload, admin.report);
}
function rpcAdminOverview(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_overview', { ctx, logger, nk }, payload, admin.overview);
}
function rpcAdminPlayer(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_player', { ctx, logger, nk }, payload, admin.player);
}
function rpcAdminRole(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_role', { ctx, logger, nk }, payload, admin.setRole);
}
function rpcAdminSuspend(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_suspend', { ctx, logger, nk }, payload, admin.suspend);
}
function rpcAdminBanRequest(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_ban_request', { ctx, logger, nk }, payload, admin.requestBan);
}
function rpcAdminBanApprove(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_ban_approve', { ctx, logger, nk }, payload, admin.approveBan);
}
function rpcAdminRevoke(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_revoke', { ctx, logger, nk }, payload, admin.revoke);
}
function rpcAdminUnban(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_unban', { ctx, logger, nk }, payload, admin.unban);
}
function rpcAdminReportClose(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_report_close', { ctx, logger, nk }, payload, admin.closeReport);
}
function rpcAdminSite(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('admin_site', { ctx, logger, nk }, payload, admin.setSite);
}
function rpcAiOverview(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('ai_overview', { ctx, logger, nk }, payload, ai.overview);
}
function rpcAiLink(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('ai_link', { ctx, logger, nk }, payload, ai.link);
}
function rpcAiUnlink(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('ai_unlink', { ctx, logger, nk }, payload, ai.unlink);
}
function rpcPetTalk(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('pet_talk', { ctx, logger, nk }, payload, ai.talk);
}

function rpcAccountExport(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('account_export', { ctx, logger, nk }, payload, account.exportData);
}
function rpcAccountDelete(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, payload: string): string {
  return handle('account_delete', { ctx, logger, nk }, payload, account.erase);
}

// Nakama's open chat would bypass the consent rules, so it stays off until moderated.
function noChat(): undefined {
  return undefined;
}
function beforeCustom(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, data: nkruntime.AuthenticateCustomRequest): nkruntime.AuthenticateCustomRequest {
  return confirmToken(ctx, nk, data);
}
function afterAuth(ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, out: nkruntime.Session): void {
  welcome(ctx, nk, out.created);
}

// The enums only exist as types here, so pass the server their text values.
function createBoard(nk: nkruntime.Nakama): void {
  const order: unknown = 'descending', operator: unknown = 'increment';
  nk.leaderboardCreate(BOARD, true, order as nkruntime.SortOrder, operator as nkruntime.Operator);
}

function InitModule(_ctx: nkruntime.Context, _logger: nkruntime.Logger, nk: nkruntime.Nakama, initializer: nkruntime.Initializer): void {
  createBoard(nk);
  // Nakama reads these calls from the source of InitModule itself, so they cannot move into a helper.
  initializer.registerRpc('me', rpcMe);
  initializer.registerRpc('pet_create', rpcPetCreate);
  initializer.registerRpc('pet_get', rpcPetGet);
  initializer.registerRpc('pet_care', rpcPetCare);
  initializer.registerRpc('pet_visit', rpcPetVisit);
  initializer.registerRpc('pet_invite', rpcPetInvite);
  initializer.registerRpc('pet_accept', rpcPetAccept);
  initializer.registerRpc('pet_leave', rpcPetLeave);
  initializer.registerRpc('pet_work', rpcPetWork);
  initializer.registerRpc('shop_buy', rpcShopBuy);
  initializer.registerRpc('pet_live', rpcPetLive);
  initializer.registerRpc('pet_mind', rpcPetMind);
  initializer.registerRpc('market_list', rpcMarketList);
  initializer.registerRpc('market_do', rpcMarketDo);
  initializer.registerRpc('pet_stop', rpcPetStop);
  initializer.registerRpc('pet_befriend', rpcPetBefriend);
  initializer.registerRpc('pet_attend', rpcPetAttend);
  initializer.registerRpc('commons_list', rpcCommonsList);
  initializer.registerRpc('commons_do', rpcCommonsDo);
  initializer.registerRpc('pet_decide', rpcPetDecide);
  initializer.registerRpc('chat_connect', rpcChatConnect);
  initializer.registerRpc('pet_breed', rpcPetBreed);
  initializer.registerRpc('pet_setting', rpcPetSetting);
  initializer.registerRpc('pet_gesture', rpcPetGesture);
  initializer.registerRpc('pet_meet', rpcPetMeet);
  initializer.registerRpc('pets_of', rpcPetsOf);
  initializer.registerRpc('friend_add', rpcFriendAdd);
  initializer.registerRpc('friend_block', rpcFriendBlock);
  initializer.registerRpc('friend_remove', rpcFriendRemove);
  initializer.registerRpc('prefs_set', rpcPrefsSet);
  initializer.registerRpc('ai_overview', rpcAiOverview);
  initializer.registerRpc('ai_link', rpcAiLink);
  initializer.registerRpc('ai_unlink', rpcAiUnlink);
  initializer.registerRpc('pet_talk', rpcPetTalk);
  initializer.registerRpc('report_player', rpcReportPlayer);
  initializer.registerRpc('admin_overview', rpcAdminOverview);
  initializer.registerRpc('admin_player', rpcAdminPlayer);
  initializer.registerRpc('admin_role', rpcAdminRole);
  initializer.registerRpc('admin_suspend', rpcAdminSuspend);
  initializer.registerRpc('admin_ban_request', rpcAdminBanRequest);
  initializer.registerRpc('admin_ban_approve', rpcAdminBanApprove);
  initializer.registerRpc('admin_revoke', rpcAdminRevoke);
  initializer.registerRpc('admin_unban', rpcAdminUnban);
  initializer.registerRpc('admin_report_close', rpcAdminReportClose);
  initializer.registerRpc('admin_site', rpcAdminSite);
  initializer.registerRpc('admin_edge', rpcAdminEdge);
  initializer.registerRpc('admin_edge_set', rpcAdminEdgeSet);
  initializer.registerRpc('account_export', rpcAccountExport);
  initializer.registerRpc('account_delete', rpcAccountDelete);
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
Object.assign(globalThis, { InitModule });
