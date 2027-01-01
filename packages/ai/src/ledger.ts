// What each provider has cost so far, kept in a file so budgets survive a restart.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Spend { day: string; month: string; dayUsd: number; monthUsd: number; dayCalls: number }

function load(file: string): Record<string, Spend> {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Record<string, Spend>;
  } catch (error) {
    // A missing file is a fresh start. A damaged one must not silently reset the budgets.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return {};
  }
}

export function ledger(now: () => Date, file?: string) {
  const usage = file ? load(file) : {};
  function spend(name: string): Spend {
    const day = now().toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    const s = (usage[name] ??= { day, month, dayUsd: 0, monthUsd: 0, dayCalls: 0 });
    if (s.day !== day) Object.assign(s, { day, dayUsd: 0, dayCalls: 0 });
    if (s.month !== month) Object.assign(s, { month, monthUsd: 0 });
    return s;
  }
  function save(): void {
    if (!file) return;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + '.tmp', JSON.stringify(usage, null, 2));
    renameSync(file + '.tmp', file);
  }
  return { spend, save };
}
