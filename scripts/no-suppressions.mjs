// Fails when code silences a checker instead of fixing what it found.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const banned = ['eslint-disable', '@ts-ignore', '@ts-expect-error', '@ts-nocheck', '#pragma warning disable', 'SuppressMessage', '<NoWarn', 'nosemgrep', 'gitleaks:allow', 'trivy:ignore', 'hadolint ignore', 'shellcheck disable'];
// The files that define the rule have to name it.
const exempt = new Set(['scripts/no-suppressions.mjs', 'eslint.config.js']);
const files = execFileSync('git', ['ls-files', '*.ts', '*.vue', '*.js', '*.mjs', '*.cs', '*.csproj', '*.props', '*.yml', '*.yaml', '*.sh', '*Dockerfile'], { encoding: 'utf8' }).split('\n').filter((f) => f && existsSync(f));
const found = files.filter((f) => !exempt.has(f)).flatMap((file) =>
  readFileSync(file, 'utf8').split('\n').flatMap((line, i) => banned.filter((b) => line.includes(b)).map((b) => `${file}:${i + 1} ${b}`)));
if (found.length) {
  console.error('Suppressions are not allowed:\n' + found.join('\n'));
  process.exit(1);
}
console.log(`no suppressions in ${files.length} files`);
