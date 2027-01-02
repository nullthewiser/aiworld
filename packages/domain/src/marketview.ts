// What each person is shown of the market.
import { finished, marketMoves, type Listing, type Trader } from './market.ts';
import type { Profile } from './profile.ts';


export type Shown = Omit<Listing, 'session' | 'by' | 'worker' | 'proposals' | 'rated'> & {
  mine: boolean; worker?: string; moves: string[];
  /** What the poster has earned in reviews. */
  poster?: Profile;
  /** The poster sees them all; anyone else only their own. */
  proposals: { name: string; note: string; profile?: Profile }[];
  proposalCount: number; canReview: boolean;
  /** Staff settled a dispute and this person may ask for it to be looked at again. */
  canAppeal: boolean;
};

// The payment reference and account ids stay on the server.
function shown(l: Listing, actor: Trader): Shown {
  const view: Partial<Listing> = { ...l };
  delete view.session;
  delete view.by;
  delete view.worker;
  delete view.rated;
  const mine = l.by === actor.id;
  const proposals = l.proposals.filter((p) => mine || p.userId === actor.id).map(({ name, note }) => ({ name, note }));
  const party = mine || l.worker?.userId === actor.id;
  return {
    ...(view as Omit<Listing, 'session' | 'by' | 'worker' | 'proposals' | 'rated'>), mine, proposals, proposalCount: l.proposals.length,
    thread: party ? l.thread : [], canAppeal: party && l.disputed === true && finished(l), canReview: party && l.status === 'done' && !l.rated.includes(mine ? 'poster' : 'worker'),
    ...(l.worker ? { worker: l.worker.name } : {}), moves: marketMoves(l, actor),
  };
}

/** Open listings are for everyone; the rest, and any work handed in, only for the two involved. */
export function marketView(listings: readonly Listing[], actor: Trader): Shown[] {
  return listings
    .filter((l) => l.status === 'open' || l.by === actor.id || l.worker?.userId === actor.id || (actor.staff === true && l.disputed === true))
    .map((l) => shown(l, actor))
    .reverse();
}
