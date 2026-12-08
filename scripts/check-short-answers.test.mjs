import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./check-short-answers.mjs', import.meta.url));

function words(n) {
  return Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
}

function run(root) {
  const r = spawnSync('node', [script, root], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout + r.stderr };
}

function fixture(cardsByFile) {
  const root = mkdtempSync(join(tmpdir(), 'short-'));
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
    ],
    'b.json': [card('blank-1', '   '), card('chars-1', 'x'.repeat(41) + (' ' + 'y'.repeat(39)).repeat(9))],
  });
  const { code, out } = run(root);
  assert.equal(code, 1);
  assert.match(out, /a\.json#missing-1: /);
  assert.match(out, /a\.json#short-1: .*words/);
  assert.match(out, /a\.json#long-1: .*words/);
  assert.match(out, /b\.json#blank-1: /);
  assert.match(out, /b\.json#chars-1: .*char/);
  assert.doesNotMatch(out, /ok-1/);
});

test('the 401-character fixture really is 401 characters and in word range', () => {
  const s = 'x'.repeat(41) + (' ' + 'y'.repeat(39)).repeat(9);
  assert.equal(s.length, 401);
  assert.equal(s.split(/\s+/).length, 10);
});

test('exits 0 when every card is valid', () => {
  const root = fixture({ 'a.json': [card('ok-1', words(10)), card('ok-2', words(80))] });
  const { code, out } = run(root);
  assert.equal(code, 0, out);
});
