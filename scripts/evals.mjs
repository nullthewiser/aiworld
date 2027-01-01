// Evals for repository skills and the in-game harness. See docs/ai-testing.md.
//   node scripts/evals.mjs check [--require]     free: every skill has cases; says which passes are out of date
//   node scripts/evals.mjs run --model <name>    asks that pinned model; paid ones need AI_PAID=1
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { capped, chooseModel, digest, runSuite, stale, uncovered } from '../packages/ai/src/evals.ts';

const root = resolve(import.meta.dirname, '..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const config = JSON.parse(read('evals/config.json'));
const lock = JSON.parse(read('evals/lock.json'));
const suites = Object.fromEntries(globSync('evals/suites/*.json', { cwd: root }).sort().map((file) => [basename(file, '.json'), JSON.parse(read(file))]));
const material = (suite) => suite.files.map(read);
const shas = Object.fromEntries(Object.entries(suites).map(([name, suite]) => [name, digest(material(suite))]));

const { values, positionals } = parseArgs({ allowPositionals: true, options: { model: { type: 'string' }, require: { type: 'boolean' } } });
if (positionals[0] === 'check') {
  const skills = globSync('.claude/skills/*/SKILL.md', { cwd: root }).map((f) => f.replaceAll('\\', '/'));
  const missing = uncovered(skills, Object.values(suites));
  const old = stale(shas, lock, config);
  if (missing.length) console.error(`No eval cases for: ${missing.join(', ')}`);
  if (old.length) console.log(`Not passed in their current form: ${old.join(', ')}. Run: node scripts/evals.mjs run --model <name>`);
  process.exit(missing.length || (values.require && old.length) ? 1 : 0);
} else if (positionals[0] === 'run') {
  const model = chooseModel(config, values.model ?? 'ollama', process.env);
  const router = capped(config, model);
  let failed = 0;
  for (const [name, suite] of Object.entries(suites)) {
    const failures = await runSuite(suite, material(suite).join('\n\n'), (prompt) => router.ask(prompt));
    console.log(`${failures.length ? 'FAIL' : 'ok  '} ${name}${failures.map((f) => `\n     ${f}`).join('')}`);
    if (failures.length) failed++;
    else lock[name] = { sha: shas[name], model: model.model, date: new Date().toISOString().slice(0, 10) };
  }
  writeFileSync(resolve(root, 'evals/lock.json'), JSON.stringify(lock, null, 2) + '\n');
  const { dayCalls, dayUsd } = router.status()[0];
  console.log(`${dayCalls} calls, US$${dayUsd.toFixed(4)} (caps: ${config.maxCalls} calls, US$${config.maxUsd})`);
  process.exit(failed ? 1 : 0);
} else {
  throw new Error('use check or run');
}
