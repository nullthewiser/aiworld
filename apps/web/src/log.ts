// One log for the screens: levels, no secrets, repeats said once, and only as loud as asked.
import { withoutSecrets } from '@creature/domain';

export const LEVELS = ['debug', 'info', 'warn', 'error'] as const;
export type Level = (typeof LEVELS)[number];
export interface Entry { at: string; level: Level; event: string; text: string; screen: string; repeats: number }

export interface LogOptions {
  level: Level;
  write: (entry: Entry) => void;
  screen?: () => string;
  now?: () => Date;
  keep?: number;
}

export const levelFrom = (search: string, recording: boolean): Level => {
  const asked = new URLSearchParams(search).get('log');
  return LEVELS.find((l) => l === asked) ?? (recording ? 'info' : 'warn');
};

export function logger({ level, write, screen = () => '', now = () => new Date(), keep = 200 }: LogOptions) {
  const recent: Entry[] = [];
  const add = (at: Level, event: string, detail: unknown = '') => {
    if (LEVELS.indexOf(at) < LEVELS.indexOf(level)) return;
    const raw = detail instanceof Error ? `${detail.name}: ${detail.message}` : String(detail);
    const text = withoutSecrets(raw).replaceAll(/\s+/g, ' ').slice(0, 300);
    const last = recent.at(-1);
    // The same thing again is counted, not written again.
    if (last?.event === event && last.text === text && last.level === at) {
      last.repeats += 1;
      return;
    }
    const entry: Entry = { at: now().toISOString(), level: at, event, text, screen: screen(), repeats: 0 };
    recent.push(entry);
    if (recent.length > keep) recent.shift();
    write(entry);
  };
  return {
    debug: (event: string, detail?: unknown) => { add('debug', event, detail); },
    info: (event: string, detail?: unknown) => { add('info', event, detail); },
    warn: (event: string, detail?: unknown) => { add('warn', event, detail); },
    error: (event: string, detail?: unknown) => { add('error', event, detail); },
    recent: (): readonly Entry[] => recent,
  };
}
export type Log = ReturnType<typeof logger>;

interface Caught { error?: unknown; message?: string; reason?: unknown }

/** Records what nothing else caught. */
export function watch(target: Pick<Window, 'addEventListener'>, log: Log): void {
  target.addEventListener('error', (e: Caught) => { log.error('uncaught', e.error ?? e.message); });
  target.addEventListener('unhandledrejection', (e: Caught) => { log.error('unhandled', e.reason); });
}
