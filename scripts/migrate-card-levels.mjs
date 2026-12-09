// Usage: node scripts/migrate-card-levels.mjs <cardsDir>
// One-off migration: card "difficulty" (Easy|Medium|Hard) becomes "level" (junior|mid|senior) in the same
// position, then LEVEL_OVERRIDES promotes the staff/principal-level cards to "olympian" and fixes misjudged
// levels. Text is rewritten in place, so each file keeps its own formatting. Safe to run again (idempotent).
// Works on every *.json in the directory, including the private behavioral.json (never promoted).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LEVELS = ['junior', 'mid', 'senior', 'olympian'];
const FROM_DIFFICULTY = { Easy: 'junior', Medium: 'mid', Hard: 'senior' };

/** Card id -> level, applied after the mechanical mapping. Reasons are in the task-1 report. */
export const LEVEL_OVERRIDES = {
  // Promoted to olympian: deep internals, distributed-consistency subtleties, hard trade-offs.
  'rt-03': 'olympian',
  'rt-07': 'olympian',
  'async-01': 'olympian',
  'plug-01': 'olympian',
  'plug-02': 'olympian',
  'cs-11': 'olympian',
  'sql-05': 'olympian',
  'msg-05': 'olympian',
  'ai-05': 'olympian',
  'sdc-03': 'olympian',
  'sdc-05': 'olympian',
  'sdc-10': 'olympian',
  'sdc-11': 'olympian',
  'sdc-13': 'olympian',
  'sdc-14': 'olympian',
  // Task 2 rebalance: routine senior interview questions, not staff/principal ones (reasons in the task-2 report).
  'async-02': 'senior',
  'ng-03': 'senior',
  'sql-03': 'senior',
  'ops-05': 'senior',
  'sdf-08': 'senior',
  'sdc-07': 'senior',
  'sdc-08': 'senior',
  // Re-levelled: clearly misjudged by the old difficulty.
  'solid-03': 'mid',
  'py-02': 'mid',
  'test-04': 'mid',
  'rt-08': 'senior',
  'sdc-02': 'senior',
  'sdc-12': 'senior',
};

const DIFFICULTY_RE = /"difficulty"(\s*):(\s*)"([^"]*)"/g;
const LEVEL_RE = /"level"(\s*):(\s*)"([^"]*)"/;
const ID_RE = /"id"\s*:\s*"((?:[^"\\]|\\.)*)"/g;

/** Migrates one card file's text. Throws (naming the card) on anything it cannot map. */
export function migrateText(text, overrides = {}) {
  let out = text.replace(DIFFICULTY_RE, (_m, a, b, value) => {
    const level = FROM_DIFFICULTY[value];
    if (!level) throw new Error(`unknown difficulty '${value}' near ${JSON.stringify(text.slice(0, 80))}`);
    return `"level"${a}:${b}"${level}"`;
  });

  for (const [id, level] of Object.entries(overrides)) {
    if (!LEVELS.includes(level)) throw new Error(`override for '${id}': unknown level '${level}'`);
    out = setLevel(out, id, level);
  }

  const cards = JSON.parse(out.replace(/^﻿/, ''));
  for (const c of cards) {
    if (!LEVELS.includes(c.level)) throw new Error(`card '${c.id}' has no valid level`);
    if ('difficulty' in c) throw new Error(`card '${c.id}' still has a difficulty`);
  }
  return out;
}

// Rewrites the "level" of the card whose "id" is `id`: the first "level" after that id, before the next id.
function setLevel(text, id, level) {
  const ids = [...text.matchAll(ID_RE)];
  const i = ids.findIndex((m) => JSON.parse(`"${m[1]}"`) === id);
  if (i < 0) return text;
  const start = ids[i].index;
  const end = i + 1 < ids.length ? ids[i + 1].index : text.length;
  const segment = text.slice(start, end);
  if (!LEVEL_RE.test(segment)) throw new Error(`card '${id}' has no level to override`);
  return text.slice(0, start) + segment.replace(LEVEL_RE, `"level"$1:$2"${level}"`) + text.slice(end);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const [dir] = process.argv.slice(2);
  if (!dir) {
    console.error('Usage: node scripts/migrate-card-levels.mjs <cardsDir>');
    process.exit(2);
  }
  const counts = Object.fromEntries(LEVELS.map((l) => [l, 0]));
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  for (const f of files) {
    const path = join(dir, f);
    const before = readFileSync(path, 'utf8');
    const after = migrateText(before, LEVEL_OVERRIDES);
    if (after !== before) writeFileSync(path, after);
    for (const c of JSON.parse(after.replace(/^﻿/, ''))) counts[c.level]++;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  console.log(`${files.length} files, ${total} cards: ` + LEVELS.map((l) => `${l} ${counts[l]}`).join(', '));
}
