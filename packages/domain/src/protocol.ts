// The messages between clients and the game server. Both sides compile against this one file.
import type { Arrangement, Design, Need, Settings, Trait } from './index.ts';

export interface GuardianView { userId: string; share: number }
export interface ProposalView { key: keyof Settings; value: unknown; approvals: string[] }
export interface PetView {
  id: string; name: string; kind: 'animal' | 'person'; species: string; color: string;
  stage: string; ageDays: number; temperament: Record<Trait, number>; retired: boolean; achievements: string[];
  // Present for guardians only.
  settings?: Settings; proposals?: ProposalView[]; environment?: boolean; needs?: Record<Need, number>;
  purse?: number; jobReadyAt?: number; arrangement?: Arrangement; parentFactor?: number; guardians?: GuardianView[];
}
export interface InviteView { petId: string; petName: string; from: string }
/** state follows Nakama: 0 friends, 1 request sent, 2 request received, 3 blocked. */
export interface FriendView { userId: string; username: string; state: number }
export interface ScoreView { username: string; score: number }
export interface Me {
  userId: string; username: string; coins: number; leaderboard: boolean;
  pets: PetView[]; invites: InviteView[]; friends: FriendView[]; board: ScoreView[];
}

interface PetRef { petId: string }
export interface Rpc {
  me: { in: Record<string, never>; out: Me };
  pet_create: { in: { name: string; design: Design }; out: PetView };
  pet_get: { in: PetRef; out: PetView };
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
}
