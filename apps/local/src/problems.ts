// What went wrong lately, for the log file and for a player asking for help. Never keys, memories or words said.
import { withoutSecrets } from '../../../packages/domain/src/index.ts';

const KEEP = 20;

export function problems(write: (line: string) => void, now: () => Date = () => new Date()) {
  const recent: string[] = [];
  let last = '';
  function note(what: string): void {
    const text = withoutSecrets(what).replaceAll(/\s+/g, ' ').slice(0, 300);
    // The same trouble again and again is said once.
    if (text === last) return;
    last = text;
    recent.push(`${now().toISOString()} ${text}`);
    if (recent.length > KEEP) recent.shift();
    write(text);
  }
  return { note, recent: (): readonly string[] => recent };
}
export type Problems = ReturnType<typeof problems>;
