import type { AiGifts, AiLimits } from './ai.ts';
import type { Shown } from './marketview.ts';
import type { Profile } from './profile.ts';
// The messages between clients and the game server. Both sides compile against this one file.
import type { Arrangement, Companion, Condition, Design, Happening, Past, Season, LoopDay, Need, Pace, Role, Settings, Trait, Used } from './index.ts';

import type { Calling } from './abilities.ts';
import type { Seen, Tally } from './commons.ts';
import type { Life } from './life.ts';
export interface GuardianView { userId: string; share: number }
export interface ProposalView { key: keyof Settings; value: unknown; approvals: string[] }
export interface PetView {
  id: string; name: string; kind: 'animal' | 'person'; species: string; color: string;
  stage: string; ageDays: number; temperament: Record<Trait, number>; retired: boolean; achievements: string[];
  /** A body from an installed pack, by its model file. */
  body?: string;
  // Present for guardians only.
  settings?: Settings; proposals?: ProposalView[]; environment?: boolean; needs?: Record<Need, number>;
  doing?: string; busyUntil?: number; at?: string; pace?: Pace; loop?: LoopDay[]; told?: string[]; certificates?: string[]; nextCourse?: { course: string; left: number };
  /** How they come across, and what they have grown into. */
  manners: string[]; leaning: string; form?: string;
  diary?: Happening[]; scene?: string; skills?: Record<string, number>; familiar?: Record<string, number>; favourite?: string; asks?: { wants: string[]; shy: boolean }; life?: Life; mood?: string; festival?: string; event?: string; calling?: Calling; routine?: string; companions?: Companion[]; history?: Past[]; season?: Season; here?: Condition; wild?: string;
  /** What you said to them lately. */
  heard?: string[];
  /** Your other characters and where they are; only when one is asked for. */
  nearby?: { name: string; at?: string }[];
  purse?: number; jobReadyAt?: number; arrangement?: Arrangement; parentFactor?: number; guardians?: GuardianView[];
}
export interface InviteView { petId: string; petName: string; from: string }
/** state follows Nakama: 0 friends, 1 request sent, 2 request received, 3 blocked. */
export interface FriendView { userId: string; username: string; state: number }
export interface ScoreView { username: string; score: number; /** This player also plays through an API key. */ scripted: boolean }
export interface Me {
  userId: string; username: string; coins: number; leaderboard: boolean;
  pets: PetView[]; invites: InviteView[]; friends: FriendView[]; board: ScoreView[];
  role: Role; programmatic: boolean; suspendedUntil: number; site: Site;
  /** Jobs waiting on this player: proposals to read, work to do or accept, payments to make. */
  waiting?: number;
  /** How worn each place is from everyone's visits. */
  trodden?: Record<string, number>;
}
export interface Site {
  announcement: string; readOnly: boolean;
  /** Staff have stopped the platform's AI for now. */
  aiPaused?: boolean;
  /** Daily tokens staff have set; anything left out keeps the server's usual number. */
  aiLimits?: AiLimits;
}
export interface ReportView { id: string; by: string; against: string; kind: string; note: string; at: number; byScript: boolean; open: boolean; resolution?: string }
export interface AuditView { at: number; by: string; action: string; target: string }
export interface PlayerView { userId: string; username: string; role: Role; suspendedUntil: number; banned: boolean; banRequestedBy?: string; /** Exams their characters have passed. */ exams: string[]; /** What their characters’ AI loops used in the last week. */ loop: { thoughts: number; tokens: number } }
export interface Overview { site: Site; reports: ReportView[]; staff: { username: string; role: Role }[]; banRequests: { username: string; by: string; reason: string }[]; audit: AuditView[]; /** What all characters’ AI loops used in the last week, and how many used one. */ loop?: { characters: number; thoughts: number; tokens: number }; contributions?: Tally[] }
type Nothing = Record<string, never>;

export interface Edge { connected: boolean; securityLevel?: string }

export interface AiTotals { calls: number; cached: number; inputTokens: number; outputTokens: number; usd: number; savedTokens: number; savedUsd: number }
export type AiSource = 'platform' | 'own';
export type AiDay = Partial<Record<AiSource, AiTotals>> & { day: string };
export interface AiLink { provider: string; model: string; inputPerM: number; outputPerM: number; dailyUsd: number }
export interface AiOverview { platform: boolean; canLink: boolean; platformDailyTokens: number; /** What is left of today's free AI, with what friends gave or were given. */ left: number; gifts: AiGifts; link?: AiLink; days: AiDay[] }
export interface AiReply { reply: string; source: AiSource; cached: boolean }

/** Everything held about one player, as they may take it away. */
export interface AccountExport {
  /** What they wrote in the shared collections. */
  shared?: Record<string, unknown[]>; market?: object; exportedAt: number; account: object; pets: object[]; stored: Record<string, { key: string; value: object }[]> }

interface PetRef { petId: string }
export interface Rpc {
  me: { in: Record<string, never>; out: Me };
  pet_create: { in: { name: string; design: Design }; out: PetView };
  pet_get: { in: PetRef; out: PetView };
  /** instead: a guardian asks for something else, dropping what is under way. */
  pet_live: { in: PetRef & { doing: string; used?: Used; instead?: boolean; by?: string }; out: PetView };
  pet_mind: { in: PetRef & Pace; out: PetView };
  pet_stop: { in: PetRef; out: PetView };
  /** offsetMinutes: how far the player's clock is ahead of UTC. */
  /** An empty address stops the posts. */
  chat_connect: { in: { url: string }; out: { chat?: string } };
  /** One thing a guardian decides: pocket money, limits, routines, voice and so on. */
  pet_decide: { in: PetRef & { what: string; value?: unknown }; out: PetView };
  market_list: { in: Record<string, never>; out: MarketView };
  market_do: { in: { move: string; id?: string; petId?: string; item?: string; work?: string; hours?: number; note?: string; applicant?: string; text?: string; stars?: number; fields?: Record<string, unknown> }; out: MarketView };
  commons_list: { in: { collection: string; search?: string }; out: { entries: Seen[]; board: { name: string; total: number; badge?: string }[] } };
  /** `move` is "add" to write a new entry, otherwise something done to an entry. */
  commons_do: { in: { collection: string; move: string; id?: string; fields?: Record<string, unknown>; value?: string }; out: { entries: Seen[]; board: { name: string; total: number; badge?: string }[] } };
  pet_attend: { in: PetRef & { place: string; offsetMinutes: number }; out: PetView };
  pet_befriend: { in: PetRef; out: { joined: boolean; kind: string; pet: PetView } };
  pet_breed: { in: PetRef & { otherPetId: string; name: string }; out: PetView };
  pet_care: { in: PetRef & { action: string }; out: { counted: boolean; points: number; coins: number; pet: PetView } };
  pet_visit: { in: PetRef; out: { counted: boolean; pet: PetView } };
  pet_invite: { in: PetRef & { username: string; share: number; arrangement: Arrangement }; out: Record<string, never> };
  pet_accept: { in: PetRef; out: PetView };
  pet_leave: { in: PetRef; out: Record<string, never> };
  pet_work: { in: PetRef & { job: string }; out: { pay: number; pet: PetView } };
  shop_buy: { in: PetRef & { item: string; from: 'wallet' | 'purse' }; out: { price: number; pet: PetView } };
  pet_setting: { in: PetRef & { key: keyof Settings; value: unknown }; out: { applied: boolean; settings: Settings } };
  pet_gesture: { in: PetRef & { gesture: string }; out: { counted: boolean } };
  pet_meet: { in: PetRef & { otherPetId: string }; out: { counted: boolean } };
  pets_of: { in: { username: string }; out: { pets: PetView[] } };
  friend_add: { in: { username: string }; out: Record<string, never> };
  friend_block: { in: { username: string }; out: Record<string, never> };
  friend_remove: { in: { username: string }; out: Record<string, never> };
  prefs_set: { in: { leaderboard: boolean }; out: { leaderboard: boolean } };
  ai_overview: { in: Nothing; out: AiOverview };
  ai_link: { in: AiLink & { key: string }; out: Nothing };
  ai_unlink: { in: Nothing; out: Nothing };
  account_export: { in: Nothing; out: AccountExport };
  account_delete: { in: { confirm: string }; out: Nothing };
  pet_talk: { in: PetRef & { message: string }; out: AiReply };
  admin_edge: { in: Nothing; out: Edge };
  admin_edge_set: { in: { underAttack?: boolean; purge?: boolean }; out: Edge };
  report_player: { in: { username: string; kind: string; note: string }; out: Nothing };
  admin_overview: { in: Nothing; out: Overview };
  admin_player: { in: { username: string }; out: PlayerView };
  admin_role: { in: { username: string; role: Role }; out: Nothing };
  admin_suspend: { in: { username: string; hours: number; reason: string }; out: Nothing };
  admin_ban_request: { in: { username: string; reason: string }; out: Nothing };
  admin_ban_approve: { in: { username: string }; out: Nothing };
  admin_revoke: { in: { username: string; course: string }; out: Nothing };
  admin_unban: { in: { username: string }; out: Nothing };
  admin_report_close: { in: { reportId: string; resolution: string }; out: Nothing };
  admin_site: { in: Site; out: Site };
}

export interface MarketView {
  listings: Shown[]; bag: Record<string, number>; coins: number; profile: Profile;
  money: 'off' | 'test' | 'live';
  /** Whether the player has said where they are paid. */
  payouts: boolean;
  /** The payment provider's page to open next. */
  url?: string;
}
