// Checks that every card in <contentDir>/cards/*.json has a valid shortAnswer.
// Usage: node scripts/check-short-answers.mjs content
// Exits 1 listing `file#id: reason` for each invalid card, 0 when all are valid.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MAX_CHARS = 400;
const MIN_WORDS = 10;
const MAX_WORDS = 80;

export function problemFor(shortAnswer) {
  if (typeof shortAnswer !== 'string') return 'missing shortAnswer';
  const text = shortAnswer.trim();
  if (text === '') return 'blank shortAnswer';
  if (shortAnswer.length > MAX_CHARS) return `${shortAnswer.length} chars (max ${MAX_CHARS})`;
  const words = text.split(/\s+/).length;
  if (words < MIN_WORDS || words > MAX_WORDS) return `${words} words (must be ${MIN_WORDS}-${MAX_WORDS})`;
  return null;
}

const root = process.argv[2];
if (!root) {
  console.error('usage: node scripts/check-short-answers.mjs <contentDir>');
  process.exit(2);
}

const dir = join(root, 'cards');
const problems = [];
let total = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const cards = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  for (const card of cards) {
    total++;
    const reason = problemFor(card.shortAnswer);
    if (reason) problems.push(`${file}#${card.id}: ${reason}`);
  }
}

if (problems.length) {
  for (const p of problems) console.log(p);
  console.log(`${problems.length} of ${total} cards have an invalid shortAnswer`);
  process.exit(1);
}
console.log(`all ${total} cards have a valid shortAnswer`);
