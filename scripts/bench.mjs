// How fast the rules that run on every request are. Fails when one falls below its floor.
import { Bench } from 'tinybench';
import * as game from '../packages/domain/src/index.ts';

// Operations a second. Set far below what a laptop does, so only a real regression trips it.
const floors = { 'screen typed words': 5000, 'list a full collection': 200 };

const library = game.collection('library');
const someone = { id: 'a', name: 'ann', staff: true };
const full = Array.from({ length: 500 }, (_, i) => ({ id: String(i), by: 'a', byName: 'ann', at: i, status: 'published', fields: { kind: 'skill', name: 'n', body: 'words '.repeat(50) }, joined: {} }));
const typed = 'A friendly sentence about the pond. '.repeat(20);

const bench = new Bench({ time: 500 });
bench.add('screen typed words', () => game.screen(typed));
bench.add('list a full collection', () => game.look(full, library, someone, 'pond'));
await bench.run();

let slow = 0;
for (const task of bench.tasks) {
  const rate = Math.round(task.result.throughput.mean);
  const ok = rate >= floors[task.name];
  slow += ok ? 0 : 1;
  console.log(`${ok ? 'ok  ' : 'SLOW'} ${task.name}: ${rate} a second (floor ${floors[task.name]})`);
}
process.exitCode = slow ? 1 : 0;
