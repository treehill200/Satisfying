/**
 * Automated registry checks: run after `tsc -b` via `npm run check`.
 * Verifies all 100 toys are registered with unique IDs, complete metadata,
 * and that every registered module file exists on disk.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(resolve(root, 'src/data/toys.ts'), 'utf8');

let failures = 0;
const fail = (msg) => {
  failures++;
  console.error(`  ✗ ${msg}`);
};

// Extract every t('id', 'name', 'desc', 'instr', 'cat', 'energy', ... import path) entry.
const q = `(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`;
const entryRe = new RegExp(
  `t\\(\\s*'([^']+)',\\s*${q},\\s*${q},\\s*${q},\\s*'([^']+)',\\s*'([^']+)',[\\s\\S]*?import\\('([^']+)'\\)`,
  'g'
);
const entries = [];
let m;
while ((m = entryRe.exec(src)) !== null) {
  entries.push({
    id: m[1],
    name: m[2] ?? m[3],
    description: m[4] ?? m[5],
    instructions: m[6] ?? m[7],
    category: m[8],
    energy: m[9],
    path: m[10],
  });
}

console.log(`Registered toys found: ${entries.length}`);
if (entries.length !== 100) fail(`expected exactly 100 toys, found ${entries.length}`);

const ids = new Set();
const validCategories = new Set(['tactile', 'fluids', 'cleaning', 'organizing', 'cutting', 'drawing', 'particles', 'physics', 'mechanical', 'nature']);
const validEnergy = new Set(['calm', 'focused', 'playful', 'chaotic']);

for (const e of entries) {
  if (ids.has(e.id)) fail(`duplicate toy id: ${e.id}`);
  ids.add(e.id);
  if (!e.name) fail(`${e.id}: missing name`);
  if (!e.description) fail(`${e.id}: missing description`);
  if (!e.instructions) fail(`${e.id}: missing instructions`);
  if (!validCategories.has(e.category)) fail(`${e.id}: invalid category "${e.category}"`);
  if (!validEnergy.has(e.energy)) fail(`${e.id}: invalid energy "${e.energy}"`);
  const file = resolve(root, 'src/data', `${e.path}.ts`);
  if (!existsSync(file)) {
    fail(`${e.id}: module file missing: ${e.path}.ts`);
  } else {
    const mod = readFileSync(file, 'utf8');
    if (!/export default/.test(mod)) fail(`${e.id}: module has no default export`);
    for (const method of ['create', 'reset', 'randomize', 'settings']) {
      if (!new RegExp(`\\b${method}\\b`).test(mod)) fail(`${e.id}: module missing "${method}"`);
    }
    if (/TODO|FIXME|placeholder/i.test(mod)) fail(`${e.id}: contains TODO/placeholder markers`);
  }
}

if (failures === 0) {
  console.log('✓ all toys registered, unique, complete, and backed by real modules');
  process.exit(0);
} else {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
