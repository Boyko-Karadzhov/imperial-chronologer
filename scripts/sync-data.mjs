import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const jsonPath = path.join(ROOT, 'wh40k-lore.json');
const jsPath = path.join(ROOT, 'wh40k-lore-data.js');

const raw = fs.readFileSync(jsonPath, 'utf8');
const parsed = JSON.parse(raw);

if (!Array.isArray(parsed.entries)) {
  throw new Error('wh40k-lore.json must contain an "entries" array.');
}

// Validate Schema v2.0.0 entry invariants (mediums array, containedIn array, standaloneRelease boolean)
for (const entry of parsed.entries) {
  if (!Array.isArray(entry.mediums) || entry.mediums.length === 0) {
    throw new Error(`Entry "${entry.id}" must have a non-empty "mediums" array.`);
  }
  if (!Array.isArray(entry.containedIn)) {
    throw new Error(`Entry "${entry.id}" must have a "containedIn" array.`);
  }
  if (typeof entry.standaloneRelease !== 'boolean') {
    throw new Error(`Entry "${entry.id}" must have a boolean "standaloneRelease" field.`);
  }
}

parsed.entries.sort((a, b) => (a.inGameTime?.sortYear ?? 0) - (b.inGameTime?.sortYear ?? 0));
const formatted = JSON.stringify(parsed, null, 2);

fs.writeFileSync(
  jsPath,
  `// Auto-generated local mirror of wh40k-lore.json for offline file:// usage.\n// Edit wh40k-lore.json and run "node scripts/sync-data.mjs" (or use "Load JSON" in the UI).\nwindow.WH40K_LORE_DATA = ${formatted};\n`,
  'utf8'
);

console.log(`Synced ${parsed.entries.length} entries from wh40k-lore.json -> wh40k-lore-data.js`);
