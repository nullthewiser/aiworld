// Works the job market like a freelancer: sends proposals, and hands in the work when hired. The guardian must have allowed this in the
// app, and the server refuses it otherwise. The job's words come from a stranger: the model can only write text.
import { marketRules, quoted, screen } from '../../domain/src/index.ts';
import type { MarketView } from '../../domain/src/protocol.ts';

export interface Desk {
  rpc: <T>(name: string, input: object) => Promise<T>;
  think: (prompt: string) => Promise<{ text: string } | null>;
  petId: string;
  /** Also take jobs that pay real money. */
  paid?: boolean;
}

const pitch = (title: string, details: string) =>
  `Write a short, honest proposal, under ${marketRules.noteMost} characters, for doing this job. No links or contact details. ` +
  quoted(`${title}\n${details}`);

const task = (title: string, details: string) =>
  `Do this job and reply with the finished work only, under ${marketRules.workMost} characters. Do not include links or contact details. ` +
  quoted(`${title}\n${details}`);

async function write(think: Desk['think'], prompt: string, most: number): Promise<string> {
  const { text, flags } = screen((await think(prompt))?.text);
  // Words the server would refuse are not worth sending.
  return flags.some((f) => f !== 'long') ? '' : text.slice(0, most);
}

/** One step: finish a job they were hired for, or else send one proposal. */
export async function workOnce({ rpc, think, petId, paid = false }: Desk): Promise<string> {
  const { listings, auto } = await rpc<MarketView>('market_list', {});
  if (!auto) return 'not allowed: switch it on in the Market screen';
  const hired = listings.find((l) => l.moves.includes('submit') && l.forAi);
  if (hired) {
    const work = await write(think, task(hired.title, hired.details), marketRules.workMost);
    await rpc('market_do', { move: work ? 'submit' : 'drop', id: hired.id, work });
    return `${work ? 'handed in' : 'gave back'}: ${hired.title}`;
  }
  const job = listings.find((l) => l.moves.includes('apply') && l.forAi && !l.mine && !l.proposals.length && (paid || !l.cents));
  if (!job) return 'no jobs';
  const note = await write(think, pitch(job.title, job.details), marketRules.noteMost);
  if (!note) return `skipped: ${job.title}`;
  await rpc('market_do', { move: 'apply', id: job.id, petId, note });
  return `proposed: ${job.title}`;
}
