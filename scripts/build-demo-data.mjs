// Usage: node scripts/build-demo-data.mjs <contentRoot> <outFile>
// Exports the interview-prep content as one static catalog.json for the read-only public demo.
// Never reads cards/behavioral.json (private), hidden tests, or solution.cs.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PRIVATE_CARD_FILES = new Set(['behavioral.json']);
const LEVELS = ['junior', 'mid', 'senior', 'olympian'];
const CORE_TRACK = 'core'; // reserved: a section shown in every field

const readText = (p) => readFileSync(p, 'utf8');
const readJson = (p) => JSON.parse(readText(p).replace(/^\uFEFF/, ''));
const sorted = (xs) => [...xs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const dirs = (d) => sorted(readdirSync(d)).filter((n) => statSync(join(d, n)).isDirectory());

export function buildCatalog(root) {
  const tracks = readJson(join(root, 'tracks.json')).map((t) => ({
    id: t.id, name: t.name, icon: t.icon, accent: t.accent, description: t.description,
    features: t.features ?? [], status: t.status,
  }));
  const trackIds = new Set([...tracks.map((t) => t.id.toLowerCase()), CORE_TRACK]);
  const sections = readJson(join(root, 'sections.json')).map((s) => {
    if (typeof s.track !== 'string' || !trackIds.has(s.track.toLowerCase()))
      throw new Error(`section '${s.id}' (${join(root, 'sections.json')}): missing or unknown track '${s.track}'`);
    return { id: s.id, name: s.name, icon: s.icon, description: s.description, track: s.track };
  });
  const ranks = readJson(join(root, 'ranks.json'))
    .map((r) => ({ id: r.id, name: r.name, title: r.title, icon: r.icon, lore: r.lore, minXp: r.minXp }))
    .sort((a, b) => a.minXp - b.minXp);
  const topics = readJson(join(root, 'topics.json')).map((t) => ({
    id: t.id, name: t.name, section: t.section, synonyms: t.synonyms ?? [], profileWeight: t.profileWeight,
  }));

  const cards = [];
  const cardsDir = join(root, 'cards');
  if (existsSync(cardsDir)) {
    const files = sorted(readdirSync(cardsDir)).filter(
      (f) => f.endsWith('.json') && !PRIVATE_CARD_FILES.has(f.toLowerCase()),
    );
    for (const f of files) {
      const topicId = basename(f, '.json');
      for (const c of readJson(join(cardsDir, f))) {
        if (!LEVELS.includes(c.level))
          throw new Error(`card '${c.id}' (${join(cardsDir, f)}): missing or unknown level '${c.level}'`);
        cards.push({
          id: c.id, topicId, kind: c.kind, question: c.question, shortAnswer: c.shortAnswer,
          answerMarkdown: c.answerMarkdown,
          tags: c.tags ?? [], level: c.level, dueDate: null,
        });
      }
    }
  }

  const lessons = [];
  const softDir = join(root, 'soft-skills');
  if (existsSync(join(softDir, 'lessons.json'))) {
    for (const l of readJson(join(softDir, 'lessons.json'))) {
      lessons.push({
        id: l.id, title: l.title, summary: l.summary, minutes: l.minutes, order: l.order,
        relatedTopicIds: l.relatedTopicIds ?? [], completed: false, markdown: readText(join(softDir, l.id + '.md')),
      });
    }
  }

  // Match ContentCatalog: order, then ordinal id.
  lessons.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const problems = [];
  const probDir = join(root, 'problems');
  if (existsSync(probDir)) {
    for (const section of dirs(probDir)) {
      for (const id of dirs(join(probDir, section))) {
        const dir = join(probDir, section, id);
        const p = readJson(join(dir, 'problem.json'));
        problems.push({
          id, title: p.title, section, pattern: p.pattern ?? '', difficulty: p.difficulty, tags: p.tags ?? [],
          solved: false,
          descriptionMarkdown: readText(join(dir, 'description.md')),
          starterCode: readText(join(dir, 'starter.cs')),
          methodName: p.methodName,
          visibleTests: (p.tests ?? [])
            .map((t) => {
              if (typeof t.hidden !== 'boolean')
                throw new Error(`problem '${id}' (${join(dir, 'problem.json')}): test '${t.name}' has missing or non-boolean 'hidden'`);
              return t;
            })
            .filter((t) => t.hidden === false)
            .map((t) => ({ name: t.name, args: t.args, expected: t.expected })),
        });
      }
    }
  }

  return { tracks, sections, topics, cards, lessons, problems, ranks };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const [contentRoot, outFile] = process.argv.slice(2);
  if (!contentRoot || !outFile) {
    console.error('Usage: node scripts/build-demo-data.mjs <contentRoot> <outFile>');
    process.exit(2);
  }
  const catalog = buildCatalog(contentRoot);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(catalog));
  console.log(
    `catalog: ${catalog.tracks.length} tracks, ${catalog.sections.length} sections, ${catalog.topics.length} topics, ${catalog.cards.length} cards, ` +
      `${catalog.lessons.length} lessons, ${catalog.problems.length} problems, ${catalog.ranks.length} ranks -> ${outFile}`,
  );
}
