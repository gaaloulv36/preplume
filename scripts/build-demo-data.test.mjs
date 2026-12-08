import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./build-demo-data.mjs', import.meta.url));

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'demo-'));
  const w = (p, c) => {
    const f = join(root, p);
    mkdirSync(join(f, '..'), { recursive: true });
    writeFileSync(f, typeof c === 'string' ? c : JSON.stringify(c));
  };
  w('ranks.json', JSON.parse(readFileSync(fileURLToPath(new URL('../content/ranks.json', import.meta.url)), 'utf8')));
  w('sections.json', [{ id: 'dotnet', name: '.NET', icon: 'code', description: 'd' }]);
  w('topics.json', [
    { id: 'csharp', name: 'C#', section: 'dotnet', profileWeight: 3, synonyms: ['c#'] },
    { id: 'behavioral', name: 'Behavioral', section: 'dotnet', profileWeight: 2, synonyms: [] },
  ]);
  const card = (id) => ({ id, kind: 'Concept', question: 'q', shortAnswer: `say ${id}`, answerMarkdown: 'a', tags: ['x'], level: 'senior' });
  w('cards/csharp.json', [card('c1'), card('c2')]);
  w('cards/behavioral.json', [card('b1')]);
  w('soft-skills/lessons.json', [
    { id: 'star', title: 'STAR', summary: 's', minutes: 5, order: 1, relatedTopicIds: ['behavioral'] },
  ]);
  w('soft-skills/star.md', '# STAR');
  w('problems/algorithms/two-sum/problem.json', {
    title: 'Two Sum', pattern: 'hash', difficulty: 'Easy', tags: ['array'], methodName: 'TwoSum',
    orderInsensitive: false,
    tests: [
      { name: 'v', args: [[1, 2], 3], expected: [0, 1], hidden: false },
      { name: 'h', args: [[1]], expected: [], hidden: true },
    ],
  });
  w('problems/algorithms/two-sum/description.md', 'desc');
  w('problems/algorithms/two-sum/starter.cs', 'class S {}');
  w('problems/algorithms/two-sum/solution.cs', 'class SECRET {}');
  const out = join(root, 'out', 'catalog.json');
  return { root, out };
}

test('exports catalog without hidden tests, solutions or behavioral cards', () => {
  const { root, out } = fixture();
  execFileSync('node', [script, root, out]);
  const raw = readFileSync(out, 'utf8');
  const c = JSON.parse(raw);

  assert.equal(c.sections.length, 1);
  assert.equal(c.topics.length, 2);
  assert.deepEqual(c.topics[0], { id: 'csharp', name: 'C#', section: 'dotnet', synonyms: ['c#'], profileWeight: 3 });
  assert.deepEqual(c.cards.map((x) => x.id), ['c1', 'c2']);
  assert.equal(c.cards[0].topicId, 'csharp');
  assert.equal(c.cards[0].shortAnswer, 'say c1');
  assert.equal(c.cards[1].shortAnswer, 'say c2');
  assert.equal(c.lessons.length, 1);
  assert.equal(c.lessons[0].markdown, '# STAR');
  assert.equal(c.problems.length, 1);

  const p = c.problems[0];
  assert.equal(p.id, 'two-sum');
  assert.equal(p.section, 'algorithms');
  assert.equal(p.starterCode, 'class S {}');
  assert.equal(p.descriptionMarkdown, 'desc');
  assert.equal(p.methodName, 'TwoSum');
  assert.deepEqual(p.visibleTests, [{ name: 'v', args: [[1, 2], 3], expected: [0, 1] }]);

  assert.ok(!raw.includes('"hidden"'));
  assert.ok(!raw.includes('SECRET'));
  assert.ok(!/referenceSolution|"solution"/.test(raw));
  assert.ok(!c.cards.some((x) => x.topicId === 'behavioral'));
  assert.ok(c.cards.every((x) => x.level === 'senior' && !('difficulty' in x)));
});

test('fails closed when a card has no valid level', () => {
  const { root, out } = fixture();
  const f = join(root, 'cards/csharp.json');
  writeFileSync(f, JSON.stringify([{ id: 'c9', kind: 'Concept', question: 'q', shortAnswer: 's', answerMarkdown: 'a', tags: [], difficulty: 'Hard' }]));
  assert.throws(() => execFileSync('node', [script, root, out], { stdio: 'pipe' }), /c9/);
  assert.ok(!existsSync(out));
});

test('fails closed when a test case has no boolean hidden flag', () => {
  const { root, out } = fixture();
  const f = join(root, 'problems/algorithms/two-sum/problem.json');
  const p = JSON.parse(readFileSync(f, 'utf8'));
  delete p.tests[1].hidden;
  writeFileSync(f, JSON.stringify(p));
  assert.throws(() => execFileSync('node', [script, root, out], { stdio: 'pipe' }), /two-sum/);
  assert.ok(!existsSync(out));
});

test('sorts lessons by order then ordinal id', () => {
  const { root, out } = fixture();
  const mk = (id, order) => ({ id, title: id, summary: 's', minutes: 1, order, relatedTopicIds: [] });
  writeFileSync(join(root, 'soft-skills/lessons.json'), JSON.stringify([mk('b', 2), mk('a', 2), mk('Z', 2), mk('z', 1)]));
  for (const id of ['a', 'b', 'Z', 'z']) writeFileSync(join(root, 'soft-skills', id + '.md'), id);
  execFileSync('node', [script, root, out]);
  assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')).lessons.map((l) => l.id), ['z', 'Z', 'a', 'b']);
});

test('exports the 10-rank ladder ordered by minXp with only public fields', () => {
  const { root, out } = fixture();
  execFileSync('node', [script, root, out]);
  const { ranks } = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(ranks.length, 10);
  assert.deepEqual(Object.keys(ranks[0]).sort(), ['icon', 'id', 'lore', 'minXp', 'name', 'title']);
  assert.equal(ranks[0].id, 'mortal');
  assert.equal(ranks[9].name, 'Zeus');
  assert.deepEqual(ranks.map((r) => r.minXp), [...ranks.map((r) => r.minXp)].sort((a, b) => a - b));
});

test('sorts ranks by minXp even if the content file is unordered', () => {
  const { root, out } = fixture();
  const f = join(root, 'ranks.json');
  writeFileSync(f, JSON.stringify([...JSON.parse(readFileSync(f, 'utf8'))].reverse()));
  execFileSync('node', [script, root, out]);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).ranks[0].id, 'mortal');
});
