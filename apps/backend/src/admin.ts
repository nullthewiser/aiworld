// Reports and moderation. Every staff action is checked against the caller's role and written to the audit log.
import { contributionTotals } from './commons.ts';
import * as game from '../../../packages/domain/src/index.ts';
import { record, roleOf, sanctionOf, siteOf, type Sanction } from './staff.ts';
import { SYSTEM, load, petIdsOf, petWrite, userId, type Call } from './store.ts';

const HOUR = game.HOUR;

export function need(call: Call, deed: game.Deed, thing: game.Thing): game.Role {
  const role = roleOf(call, call.userId);
  if (!game.abilityFor(role).can(deed, thing)) throw Error('your role does not allow this');
  return role;
}

export function audit({ nk, username, now }: Call, action: string, target: string): void {
  nk.storageWrite([record('audit', `${now}-${nk.uuidv4()}`, { at: now, by: username, action, target })]);
}

const text = (value: unknown, what: string, max = 500): string => {
  const clean = typeof value === 'string' && value.length <= max ? game.cleanText(value) : '';
  if (!clean) throw Error(`${what} is required, up to ${max} characters`);
  return clean;
};

const all = <T>({ nk }: Call, collection: string): (T & { key: string })[] =>
  (nk.storageList(SYSTEM, collection, 100).objects ?? []).map((o) => ({ ...(o.value as unknown as T), key: o.key }));

const nameOf = ({ nk }: Call, id: string): string => nk.usersGetId([id])[0]?.username ?? '';

export function report(call: Call, req: { username?: unknown; kind?: unknown; note?: unknown }): object {
  const against = userId(call, req.username);
  if (against === call.userId) throw Error('you cannot report yourself');
  if (typeof req.kind !== 'string' || !game.access.reportKinds.includes(req.kind)) throw Error('unknown kind of report');
  const id = call.nk.uuidv4();
  const report: game.ReportView = { id, by: call.username, against: nameOf(call, against), kind: req.kind, note: text(req.note, 'a note'), at: call.now, byScript: call.programmatic, open: true };
  // One open report per pair and kind, so reporting cannot be used to flood moderators.
  call.nk.storageWrite([record('reports', `${call.userId}.${against}.${req.kind}`, report)]);
  return {};
}

// Asked for and not yet decided.
const asked = <T extends Sanction>(s: T): s is T & { banRequestedBy: string } => Boolean(s.banRequestedBy) && !s.banned;

export function overview(call: Call): game.Overview {
  const role = need(call, 'read', 'Report');
  const can = game.abilityFor(role);
  const sanctions = can.can('read', 'Player') ? all<Sanction>(call, 'sanctions') : [];
  return {
    site: siteOf(call),
    reports: all<game.ReportView>(call, 'reports').map((r) => ({ ...r, id: r.key })),
    staff: can.can('assign', 'Staff') ? all<{ role: game.Role }>(call, 'staff').map((s) => ({ username: nameOf(call, s.key), role: s.role })) : [],
    banRequests: sanctions.filter(asked).map((s) => ({ username: nameOf(call, s.key), by: nameOf(call, s.banRequestedBy), reason: s.banReason ?? '' })),
    ...(can.can('read', 'Player') ? { loop: everyLoop(call), contributions: contributionTotals(call) } : {}),
    audit: can.can('read', 'Audit') ? all<game.AuditView>(call, 'audit').sort((a, b) => b.at - a.at) : [],
  };
}

const petsOf = (call: Call, id: string) => petIdsOf(call, id).map((petId) => load(call, petId));

// Counts only, never what was thought or said.
const lastWeek = (call: Call, loops: game.LoopDay[]): { thoughts: number; tokens: number } => {
  const days = loops.filter((d) => d.day > game.dayOf(call.now) - 7);
  return { thoughts: days.reduce((sum, d) => sum + d.thoughts, 0), tokens: days.reduce((sum, d) => sum + d.inputTokens + d.outputTokens, 0) };
};

// Every character belongs to the system user, so one walk through them covers all players.
function everyLoop(call: Call): game.Overview['loop'] {
  let loops: game.LoopDay[] = [];
  let characters = 0;
  let cursor: string | undefined;
  do {
    const page = call.nk.storageList(SYSTEM, 'pets', 100, cursor);
    const found = (page.objects ?? []).map((o) => (o.value as unknown as game.Pet).loop ?? []);
    characters += found.filter((days) => days.some((d) => d.day > game.dayOf(call.now) - 7)).length;
    loops = loops.concat(...found);
    cursor = page.cursor;
  } while (cursor);
  return { characters, ...lastWeek(call, loops) };
}

const loopUse = (call: Call, id: string): game.PlayerView['loop'] =>
  lastWeek(call, ([] as game.LoopDay[]).concat(...petsOf(call, id).map(({ pet }) => pet.loop ?? [])));

function examsOf(call: Call, id: string): string[] {
  const passed = ([] as string[]).concat(...petsOf(call, id).map(({ pet }) => pet.life?.passed ?? []));
  return passed.filter((course, i) => passed.indexOf(course) === i);
}

export function player(call: Call, req: { username?: unknown }): game.PlayerView {
  need(call, 'read', 'Player');
  const id = userId(call, req.username);
  const s = sanctionOf(call, id);
  return { userId: id, username: nameOf(call, id), role: roleOf(call, id), suspendedUntil: s.until, banned: s.banned, banRequestedBy: s.banRequestedBy, loop: loopUse(call, id), exams: examsOf(call, id) };
}

export function setRole(call: Call, req: { username?: unknown; role?: unknown }): object {
  need(call, 'assign', 'Staff');
  const id = userId(call, req.username);
  if (!game.isRole(req.role)) throw Error('unknown role');
  if (req.role === 'player') call.nk.storageDelete([{ collection: 'staff', key: id, userId: SYSTEM }]);
  else call.nk.storageWrite([record('staff', id, { role: req.role })]);
  audit(call, 'role ' + req.role, nameOf(call, id));
  return {};
}

// Staff cannot be sanctioned; an admin has to take the role away first.
function target(call: Call, username: unknown): string {
  const id = userId(call, username);
  if (roleOf(call, id) !== 'player') throw Error('remove their staff role first');
  return id;
}

const sanction = (call: Call, id: string, change: Partial<Sanction>): void => {
  call.nk.storageWrite([record('sanctions', id, { ...sanctionOf(call, id), ...change })]);
};

export function suspend(call: Call, req: { username?: unknown; hours?: unknown; reason?: unknown }): object {
  const role = need(call, 'suspend', 'Player');
  const id = target(call, req.username);
  const max = game.access.maxSuspendHours[role === 'admin' ? 'admin' : 'moderator'];
  if (typeof req.hours !== 'number' || Number.isNaN(req.hours) || req.hours < 0 || req.hours > max) throw Error(`between 0 and ${max} hours`);
  sanction(call, id, { until: req.hours ? call.now + req.hours * HOUR : 0, reason: text(req.reason, 'a reason') });
  audit(call, `suspend ${req.hours}h`, nameOf(call, id));
  return {};
}

export function requestBan(call: Call, req: { username?: unknown; reason?: unknown }): object {
  need(call, 'requestBan', 'Player');
  const id = target(call, req.username);
  sanction(call, id, { banRequestedBy: call.userId, banReason: text(req.reason, 'a reason') });
  audit(call, 'ban requested', nameOf(call, id));
  return {};
}

// A ban takes two people: whoever asked cannot approve.
export function approveBan(call: Call, req: { username?: unknown }): object {
  need(call, 'ban', 'Player');
  const id = target(call, req.username);
  const asked = sanctionOf(call, id).banRequestedBy;
  if (!asked) throw Error('ask for the ban first');
  if (asked === call.userId) throw Error('another admin has to approve your request');
  sanction(call, id, { banned: true, until: Number.MAX_SAFE_INTEGER });
  call.nk.usersBanId([id]);
  audit(call, 'ban approved', nameOf(call, id));
  return {};
}

/** Takes an exam pass away from a player's characters, so it has to be sat again. */
export function revoke(call: Call, req: { username?: unknown; course?: unknown }): object {
  need(call, 'suspend', 'Player');
  const id = userId(call, req.username);
  const held = petsOf(call, id).filter(({ pet }) => pet.life?.passed?.includes(String(req.course)));
  if (!held.length) throw Error('they have not passed that');
  call.nk.storageWrite(held.map(({ pet, version }) => petWrite({ ...pet, life: { ...pet.life, passed: pet.life?.passed?.filter((c) => c !== req.course) } }, version)));
  audit(call, 'revoke ' + String(req.course), nameOf(call, id));
  return {};
}

export function unban(call: Call, req: { username?: unknown }): object {
  need(call, 'ban', 'Player');
  const id = userId(call, req.username);
  call.nk.usersUnbanId([id]);
  call.nk.storageDelete([{ collection: 'sanctions', key: id, userId: SYSTEM }]);
  audit(call, 'unban', nameOf(call, id));
  return {};
}

export function closeReport(call: Call, req: { reportId?: unknown; resolution?: unknown }): object {
  need(call, 'resolve', 'Report');
  const key = text(req.reportId, 'reportId', 200);
  const found = call.nk.storageRead([{ collection: 'reports', key, userId: SYSTEM }])[0];
  if (!found) throw Error('no such report');
  call.nk.storageWrite([record('reports', key, { ...found.value, open: false, resolution: text(req.resolution, 'what was done') })]);
  audit(call, 'report closed', String(found.value.against));
  return {};
}

function siteChange(site: game.Site): string {
  if (site.readOnly) return 'site read-only';
  return site.aiPaused ? 'AI paused' : 'site updated';
}

// Only whole numbers above nothing: stopping the free AI altogether is what the pause is for.
function aiLimits(asked: unknown): game.AiLimits {
  const limits: game.AiLimits = {};
  for (const who of game.AI_LIMITS) {
    const value = (asked as Partial<Record<keyof game.AiLimits, unknown>> | undefined)?.[who];
    if (value === undefined) continue;
    if (typeof value !== 'number' || !(value >= 1 && value <= game.ai.maxStaffLimit) || Math.floor(value) !== value) throw Error(`a daily AI limit is a whole number from 1 to ${game.ai.maxStaffLimit}`);
    limits[who] = value;
  }
  return limits;
}

export function setSite(call: Call, req: { announcement?: unknown; readOnly?: unknown; aiPaused?: unknown; aiLimits?: unknown }): game.Site {
  need(call, 'update', 'Site');
  if (typeof req.announcement !== 'string' || req.announcement.length > 200 || typeof req.readOnly !== 'boolean') throw Error('an announcement up to 200 characters, and read-only yes or no');
  const site = { announcement: req.announcement, readOnly: req.readOnly, aiPaused: req.aiPaused === true, aiLimits: aiLimits(req.aiLimits) };
  call.nk.storageWrite([record('settings', 'site', site)]);
  audit(call, siteChange(site), 'site');
  return site;
}
