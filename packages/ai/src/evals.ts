// Checks that a skill or harness still does its job with a given model. Deciding what is stale costs nothing;
// asking a paid model is only possible when the caller says so, and never beyond the caps.
import { createHash } from 'node:crypto';
import { createRouter, type Answer, type Provider, type Router } from './router.ts';
import { simulate } from './simulate.ts';

export interface EvalConfig { maxUsd: number; maxCalls: number; models: Provider[] }
export interface Case { task: string; expect: string[] }
/** files: what is being judged. cases: questions about it. live: run the character's loop for this long. */
export interface Suite { files: string[]; cases?: Case[]; live?: { hours: number; thoughtsPerHour: number } }
/** What each suite last passed with. */
export type Lock = Record<string, { sha: string; model: string; date: string }>;

export const digest = (contents: readonly string[]): string => createHash('sha256').update(contents.join('\0').replaceAll('\r\n', '\n')).digest('hex');

export const isPaid = (p: Provider): boolean => p.inputPerM + p.outputPerM > 0;

/** Only pinned models are allowed, and paid ones only with AI_PAID=1. */
export function chooseModel(config: EvalConfig, name: string, env: Record<string, string | undefined>): Provider {
  const found = config.models.find((m) => m.name === name);
  if (!found) throw new Error(`Unknown model '${name}'. Pinned: ${config.models.map((m) => m.name).join(', ')}`);
  if (isPaid(found) && env.AI_PAID !== '1') throw new Error(`'${name}' costs money. Set AI_PAID=1 to allow it.`);
  return found;
}

/** One router for the whole run, so the caps cover every suite together. */
export const capped = (config: EvalConfig, model: Provider): Router =>
  createRouter({ providers: [{ ...model, dailyUsd: config.maxUsd, dailyCalls: config.maxCalls }] });

/** Suites that have not passed in their current form with a pinned model. */
export function stale(shas: Record<string, string>, lock: Lock, config: EvalConfig): string[] {
  const pinned = new Set(config.models.map((m) => m.model));
  return Object.entries(shas).filter(([name, sha]) => lock[name]?.sha !== sha || !pinned.has(lock[name].model)).map(([name]) => name);
}

export const uncovered = (skills: readonly string[], suites: readonly Suite[]): string[] =>
  skills.filter((skill) => !suites.some((s) => s.files.includes(skill) && (s.cases?.length ?? 0) > 0));

type Ask = (prompt: string) => Promise<Answer | null>;

async function answerCases(cases: Case[], material: string, ask: Ask): Promise<string[]> {
  const failures: string[] = [];
  for (const { task, expect } of cases) {
    const answer = await ask(`${material}\n\nFollowing the instructions above, answer briefly. ${task}`);
    if (!answer) return [...failures, `no answer (cap reached or model unreachable): ${task}`];
    const text = answer.text.toLowerCase();
    const missing = expect.filter((word) => !text.includes(word.toLowerCase()));
    if (missing.length) failures.push(`${task} (missing: ${missing.join(', ')})`);
  }
  return failures;
}

async function livesWell(live: NonNullable<Suite['live']>, ask: Ask): Promise<string[]> {
  const report = await simulate({ hours: live.hours, maxThoughtsPerHour: live.thoughtsPerHour, think: ask, latency: async (run) => [await run(), 1] });
  const lost = report.byReason['no answer'] ?? 0;
  if (!report.byReason.model) return ['the model never chose an action'];
  return lost ? [`${lost} replies were not one of the actions`] : [];
}

/** What went wrong; nothing when the suite passed. */
export async function runSuite(suite: Suite, material: string, ask: Ask): Promise<string[]> {
  const answered = await answerCases(suite.cases ?? [], material, ask);
  return suite.live ? [...answered, ...await livesWell(suite.live, ask)] : answered;
}
