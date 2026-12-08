import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { problemFor, countSentences } from './check-short-answers.mjs';

const script = fileURLToPath(new URL('./check-short-answers.mjs', import.meta.url));
const roots = [];
after(() => {
  for (const r of roots) rmSync(r, { recursive: true, force: true });
});

function words(n) {
  return Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
}

// 41 + 9 * 40 = 401 characters, 10 words, 1 sentence.
const chars401 = 'x'.repeat(41) + (' ' + 'y'.repeat(39)).repeat(9);
const chars400 = 'x'.repeat(40) + (' ' + 'y'.repeat(39)).repeat(9);
const fourSentences = 'One two three. Four five six. Seven eight nine. Ten eleven twelve.';

function run(root) {
  const r = spawnSync(process.execPath, [script, root], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}

function fixture(cardsByFile) {
  const root = mkdtempSync(join(tmpdir(), 'short-'));
  roots.push(root);
  mkdirSync(join(root, 'cards'), { recursive: true });
  for (const [file, cards] of Object.entries(cardsByFile)) {
    writeFileSync(join(root, 'cards', file), JSON.stringify(cards, null, 2));
  }
  return root;
}

const card = (id, shortAnswer) => {
  const c = { id, kind: 'Concept', question: 'q', answerMarkdown: 'a', tags: ['x'], difficulty: 'Easy' };
  if (shortAnswer !== undefined) c.shortAnswer = shortAnswer;
  return c;
};

test('reports every invalid card and exits 1', () => {
  const root = fixture({
    'a.json': [
      card('ok-1', words(30)),
      card('missing-1'),
      card('short-1', words(5)),
      card('long-1', words(90)),
      card('sentences-1', fourSentences),
    ],
    'b.json': [card('blank-1', '   '), card('chars-1', chars401)],
  });
  const { code, out } = run(root);
  assert.equal(code, 1);
  assert.match(out, /a\.json#missing-1: missing shortAnswer/);
  assert.match(out, /b\.json#blank-1: blank shortAnswer/);
  assert.match(out, /a\.json#short-1: 5 words/);
  assert.match(out, /a\.json#long-1: 90 words/);
  assert.match(out, /a\.json#sentences-1: 4 sentences \(max 3\)/);
  assert.match(out, /b\.json#chars-1: 401 chars/);
  assert.doesNotMatch(out, /ok-1/);
});

test('fixtures have the intended sizes', () => {
  assert.equal(chars401.length, 401);
  assert.equal(chars400.length, 400);
  assert.equal(chars400.split(/\s+/).length, 10);
});

test('boundaries: 400 chars, 10 and 80 words pass; 401 chars and 4 sentences fail', () => {
  assert.equal(problemFor(chars400), null);
  assert.equal(problemFor(words(10)), null);
  assert.equal(problemFor(words(80)), null);
  assert.equal(problemFor(chars401), '401 chars (max 400)');
  assert.equal(problemFor(fourSentences), '4 sentences (max 3)');
  assert.equal(problemFor(words(9)), '9 words (must be 10-80)');
  assert.equal(problemFor(words(81)), '81 words (must be 10-80)');
});

test('char limit applies to the trimmed text', () => {
  assert.equal(problemFor(`  ${chars400}  `), null);
});

test('sentence counting ignores abbreviations, decimals, versions and nullable types', () => {
  assert.equal(countSentences('Use a cache, e.g. Redis, i.e. a distributed one. Done.'), 2);
  assert.equal(countSentences('It runs on .NET 10 and C# 14, not 4.7.2 or 3.5 versions.'), 1);
  assert.equal(countSentences('string? means maybe null. That is all.'), 2);
  assert.equal(countSentences('Is it safe? Yes! It is.'), 3);
  assert.equal(countSentences('No terminator at the end'), 1);
  assert.equal(countSentences('Three. Sentences. Here.'), 3);
});

test('exits 0 when every card is valid', () => {
  const root = fixture({ 'a.json': [card('ok-1', words(10)), card('ok-2', words(80))] });
  const { code, out } = run(root);
  assert.equal(code, 0, out);
});
