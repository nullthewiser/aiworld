// Fails the build if a library is built into the desktop app without its licence notice going with it.
// Run from apps/desktop, after the app is built.
import { readFileSync } from 'node:fs';
import process from 'node:process';

const read = (path) => readFileSync(path, 'utf8');
const app = read('../web/dist/licences-app.txt');
const computer = read('../web/dist/licences-computer.txt');

const inside = new Set();
for (const file of Object.keys(JSON.parse(read('local-bundle.json')).inputs)) {
  const [, path] = /.*node_modules\/(.+)/.exec(file) ?? [];
  if (path) inside.add(path.split('/').slice(0, path.startsWith('@') ? 2 : 1).join('/'));
}
const missing = [...inside].filter((name) => !app.includes(`Name: ${name}\n`) && !computer.includes(`- ${name}@`));
if (missing.length) {
  console.error('No licence notice for: ' + missing.join(', '));
  process.exitCode = 1;
}
