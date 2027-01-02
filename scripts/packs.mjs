// Checks contributed packs and lists them for the game. `npm run packs` checks; `npm run packs -- index` also
// updates the list; `npm run packs -- new <id>` starts one.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import validator from 'gltf-validator';
import { packManifest, packRules } from '../packages/domain/src/pack.ts';

const root = 'apps/web/public/models/packs';
const list = 'packages/domain/rules/packs.json';
const [command = 'check', name] = process.argv.slice(2);

function start(id) {
  packManifest({ id, title: id, author: 'you', licence: 'CC0-1.0' });
  const dir = join(root, id);
  mkdirSync(dir);
  writeFileSync(join(dir, 'pack.json'), JSON.stringify({ id, title: id, author: 'your name', licence: 'CC0-1.0', source: 'where it came from', models: [], textures: [] }, null, 2) + '\n');
  writeFileSync(join(dir, 'LICENSE'), 'Who made these files, where they came from and their licence.\n');
  console.log(`Add your files to ${dir}, list them in pack.json, then run: npm run packs -- index`);
}

async function model(path) {
  const report = await validator.validateBytes(new Uint8Array(readFileSync(path)));
  const problems = report.issues.messages.filter((m) => m.severity === 0).map((m) => m.message);
  // Everything must be inside the file, so a model can never fetch from somewhere else.
  if (report.info.resources?.some((r) => r.storage === 'external')) problems.push('it refers to files outside itself');
  return problems.map((p) => `${path}: ${p}`);
}

// The named moves must be in the file, or the character would slide about without them.
function lacks(path, moves) {
  const file = readFileSync(path);
  const { animations = [] } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8'));
  return moves.filter((move) => !animations.some((a) => a.name === move)).map((move) => `${path}: has no animation called ${move}`);
}

// A file that is not there or not a model has already been reported, so its moves are not looked for.
function addBodies(dir, id, bodies, installed, sound) {
  installed.push(...bodies.map((body) => ({ ...body, model: `packs/${id}/${body.model}` })));
  return sound ? bodies.flatMap((body) => lacks(join(dir, body.model), [body.idle, body.walk])) : [];
}

// Two packs cannot both bring a path or an ability of one name.
function addPaths(dir, paths, installed) {
  const names = (list) => list.flatMap((p) => [p.id, ...p.abilities.map((a) => a.name)]);
  const problems = [];
  for (const path of paths) {
    const known = names(installed), twice = names([path]).filter((n, i, all) => known.includes(n) || all.indexOf(n) !== i);
    if (twice.length) problems.push(`${dir}: the name ${twice[0]} is used twice`);
    installed.push(path);
  }
  return problems;
}

async function check(id, installed) {
  const dir = join(root, id);
  const pack = packManifest(JSON.parse(readFileSync(join(dir, 'pack.json'), 'utf8')));
  const wanted = [...pack.models, ...pack.textures];
  const problems = readdirSync(dir).filter((f) => ![...wanted, 'pack.json', 'LICENSE'].includes(f)).map((f) => `${dir}/${f}: not listed in pack.json`);
  if (pack.id !== id) problems.push(`${dir}: the id must match the folder`);
  if (!existsSync(join(dir, 'LICENSE'))) problems.push(`${dir}: needs a LICENSE file`);
  for (const file of wanted) {
    const path = join(dir, file);
    if (!existsSync(path)) problems.push(`${path}: missing`);
    else if (statSync(path).size > packRules.limits.fileBytes) problems.push(`${path}: over ${packRules.limits.fileBytes} bytes`);
  }
  if (!problems.length) for (const file of pack.models) problems.push(...(await model(join(dir, file))));
  installed.models.push(...pack.models.map((f) => `packs/${id}/${f}`));
  installed.textures.push(...pack.textures.map((f) => `packs/${id}/${f}`));
  problems.push(...addPaths(dir, pack.paths ?? [], installed.paths));
  problems.push(...addBodies(dir, id, pack.characters ?? [], installed.characters, !problems.length));
  return problems;
}

// Puts textures a .glb points to inside the file, which packs require. Kenney's models come this way.
function embed(path) {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
  let bin = file.subarray(28 + jsonLength);
  for (const image of json.images ?? []) {
    if (!image.uri) continue;
    const data = readFileSync(join(path, '..', image.uri));
    const padded = Buffer.alloc(Math.ceil(data.length / 4) * 4);
    data.copy(padded);
    json.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: data.length });
    Object.assign(image, { bufferView: json.bufferViews.length - 1, mimeType: image.uri.endsWith('.png') ? 'image/png' : 'image/jpeg' });
    delete image.uri;
    bin = Buffer.concat([bin, padded]);
  }
  json.buffers[0].byteLength = bin.length;
  const text = Buffer.from(JSON.stringify(json).padEnd(Math.ceil(Buffer.byteLength(JSON.stringify(json)) / 4) * 4, ' '));
  const word = (...n) => Buffer.from(new Uint32Array(n).buffer);
  writeFileSync(path, Buffer.concat([word(0x46546c67, 2, 28 + text.length + bin.length), word(text.length, 0x4e4f534a), text, word(bin.length, 0x004e4942), bin]));
}

if (command === 'embed') embed(name);
else if (command === 'new') start(name);
else {
  const installed = { models: [], textures: [], paths: [], characters: [] };
  const problems = [];
  for (const id of readdirSync(root).sort()) problems.push(...(await check(id, installed)));
  const rules = JSON.parse(readFileSync(list, 'utf8'));
  if (command === 'index') writeFileSync(list, JSON.stringify({ ...rules, installed }, null, 2) + '\n');
  else if (JSON.stringify(rules.installed) !== JSON.stringify(installed)) problems.push('the list is out of date: run npm run packs -- index');
  for (const p of problems) console.error(p);
  console.log(problems.length ? `${problems.length} problem(s)` : 'packs are fine');
  process.exitCode = problems.length ? 1 : 0;
}
