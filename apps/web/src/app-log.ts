// The log the app uses: the browser console, plus wherever a recording is being sent.
import { levelFrom, logger, type Entry } from './log.ts';

type Forward = (entry: Entry) => void;
let forward: Forward | undefined;
export const sendLogsTo = (to: Forward | undefined): void => { forward = to; };

export const log = logger({
  level: levelFrom(location.search, new URLSearchParams(location.search).has('perf')),
  screen: () => location.hash.replace('#', '').split('/').find(Boolean) ?? '',
  write: (entry) => {
    console[entry.level](`[${entry.event}] ${entry.text}`);
    forward?.(entry);
  },
});
