// How far the next release is, counted from the tables in docs/backlog.md: done counts 1, partial one half.
// `npm run progress` prints it; `npm run progress -- write` puts it at the top of the backlog.
import { readFileSync, writeFileSync } from 'node:fs';

const path = 'docs/backlog.md';
// Not part of the next release's work: who holds what, and the first release's own list.
const skip = ['0.2 status', 'Who is doing what', 'Hardening the MVP release'];
const START = '<!-- progress -->';
const END = '<!-- /progress -->';

const areas = [];
let area;
// What the open rows wait on, from the words after "open".
const waiting = { 'Ready to build now': 0, 'Needs you': 0, 'Needs Docker': 0, 'Waits on another item': 0 };
const kinds = [['needs you', 'Needs you'], ['needs docker', 'Needs Docker'], ['after', 'Waits on another item'], ['(', 'Needs you'], ['decision', 'Needs you']];
const waitsOn = (state) => kinds.find(([word]) => state.includes(word))?.[1] ?? 'Ready to build now';
function tally(state) {
  if (['built', 'done', 'source done'].some((word) => state.startsWith(word))) area.done++;
  else if (state.startsWith('partial')) area.partial++;
  else {
    area.open++;
    waiting[waitsOn(state)]++;
  }
}
// Only tables that end in a State or Status column list work; others explain something.
let counting = false;
for (const line of readFileSync(path, 'utf8').split('\n')) {
  if (line.startsWith('## ')) {
    const name = line.slice(3).replace(/ \(.*/, '');
    area = skip.some((s) => name.startsWith(s)) ? undefined : { name, done: 0, partial: 0, open: 0 };
    if (area) areas.push(area);
  } else if (!line.startsWith('|')) {
    counting = false;
  } else if (/\| (State|Status) \|$/.test(line)) {
    counting = true;
  } else if (area && counting && !line.startsWith('| ---')) {
    const state = (line.split('|').at(-2) ?? '').trim().toLowerCase();
    tally(state);
  }
}
const sum = (key) => areas.reduce((total, a) => total + a[key], 0);
const percent = ({ done, partial, open }) => Math.round((100 * (done + partial / 2)) / (done + partial + open));
const all = { name: 'Whole backlog', done: sum('done'), partial: sum('partial'), open: sum('open') };
const row = (a) => `| ${a.name} | ${a.done} | ${a.partial} | ${a.open} | ${percent(a)}% |`;
const table = [`**${percent(all)}% complete.** Done counts 1, partial one half. Source written is not the same as validated.`, '',
  '| Open items | Count |', '| --- | --- |', ...Object.entries(waiting).map(([what, n]) => `| ${what} | ${n} |`), '',
  '| Area | Done | Partial | Open | Complete |', '| --- | --- | --- | --- | --- |', ...areas.filter((a) => a.done + a.partial + a.open).map(row), row(all)].join('\n');

if (process.argv[2] === 'write') {
  const text = readFileSync(path, 'utf8');
  writeFileSync(path, text.slice(0, text.indexOf(START) + START.length) + '\n' + table + '\n' + text.slice(text.indexOf(END)));
}
console.log(table);
