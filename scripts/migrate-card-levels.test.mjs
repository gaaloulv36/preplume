import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { migrateText, LEVEL_OVERRIDES } from './migrate-card-levels.mjs';

const script = fileURLToPath(new URL('./migrate-card-levels.mjs', import.meta.url));

const pretty = `[
  {
    "id": "a-1",
    "kind": "Concept",
    "question": "q",
    "tags": ["x"],
    "difficulty": "Easy"
  },
  {
    "id": "a-2",
    "kind": "Concept",
    "difficulty": "Medium",
    "question": "q"
  },
  {
    "id": "a-3",
    "kind": "Concept",
    "question": "mentions \\"difficulty\\" in text",
    "difficulty":"Hard"
  }
]
`;

test('maps Easy/Medium/Hard to junior/mid/senior in place, keeping the formatting', () => {
  const out = migrateText(pretty);
  assert.equal(
    out,
    pretty
      .replace('"difficulty": "Easy"', '"level": "junior"')
      .replace('"difficulty": "Medium"', '"level": "mid"')
      .replace('"difficulty":"Hard"', '"level":"senior"'),
  );
  const cards = JSON.parse(out);
  assert.deepEqual(cards.map((c) => c.level), ['junior', 'mid', 'senior']);
  assert.ok(cards.every((c) => !('difficulty' in c)));
  // key order is unchanged
  assert.deepEqual(Object.keys(cards[1]), ['id', 'kind', 'level', 'question']);
});

test('keeps a single-line layout and a BOM', () => {
  const line = '\uFEFF[ { "id": "x", "kind": "Concept", "tags": [], "difficulty": "Medium" } ]';
  assert.equal(migrateText(line), '\uFEFF[ { "id": "x", "kind": "Concept", "tags": [], "level": "mid" } ]');
});

test('applies overrides by id and is idempotent', () => {
  const once = migrateText(pretty, { 'a-3': 'olympian', 'a-1': 'mid' });
  assert.deepEqual(JSON.parse(once).map((c) => c.level), ['mid', 'mid', 'olympian']);
  assert.equal(migrateText(once, { 'a-3': 'olympian', 'a-1': 'mid' }), once);
});

test('ignores overrides for ids not in the file', () => {
  assert.equal(migrateText(pretty, { 'zzz-9': 'olympian' }), migrateText(pretty));
});

test('fails on an unknown difficulty or a card left without a level', () => {
  assert.throws(() => migrateText('[ { "id": "x", "difficulty": "Insane" } ]'), /x/);
  assert.throws(() => migrateText('[ { "id": "x", "kind": "Concept" } ]'), /x/);
  assert.throws(() => migrateText(pretty, { 'a-1': 'god' }), /god/);
});

test('overrides never promote a behavioral card and stay inside the allowed levels', () => {
  for (const [id, level] of Object.entries(LEVEL_OVERRIDES)) {
    assert.ok(['junior', 'mid', 'senior', 'olympian'].includes(level), id);
    assert.ok(!id.startsWith('beh'), id);
  }
});

test('CLI rewrites every json file in a directory', () => {
  const dir = mkdtempSync(join(tmpdir(), 'levels-'));
  writeFileSync(join(dir, 'a.json'), pretty);
  writeFileSync(join(dir, 'b.json'), '[ { "id": "b-1", "kind": "Concept", "difficulty": "Easy" } ]\n');
  execFileSync('node', [script, dir]);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'a.json'), 'utf8')).map((c) => c.level), ['junior', 'mid', 'senior']);
  assert.equal(readFileSync(join(dir, 'b.json'), 'utf8'), '[ { "id": "b-1", "kind": "Concept", "level": "junior" } ]\n');
});

test('re-running the overrides over the committed card files changes nothing', () => {
  // Keeps LEVEL_OVERRIDES in step with later re-levelling, so a re-run can never undo it.
  const dir = fileURLToPath(new URL('../content/cards/', import.meta.url));
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.json') && n !== 'behavioral.json')) {
    const text = readFileSync(join(dir, f), 'utf8');
    assert.equal(migrateText(text, LEVEL_OVERRIDES), text, f);
  }
});
