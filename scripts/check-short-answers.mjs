// Checks that every card in <contentDir>/cards/*.json has a valid shortAnswer.
// Usage: node scripts/check-short-answers.mjs content
// Exits 1 listing `file#id: reason` for each invalid card, 0 when all are valid.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_CHARS = 400;
const MIN_WORDS = 10;
const MAX_WORDS = 80;
const MAX_SENTENCES = 3;

const ABBREVIATIONS = /\b(e\.g|i\.e|vs|etc|cf|approx)\./gi;

// Counts sentences: a sentence ends at ., ! or ? followed by whitespace or the end of the text.
// Abbreviations (e.g., i.e., vs.) are ignored; decimals and versions (4.7.2, .NET) never match
// because no whitespace follows the dot. A "?" only ends a sentence when the next word starts
// with a capital letter, digit or "[" (so "string? means" is one sentence).
export function countSentences(text) {
  const masked = text.trim().replace(ABBREVIATIONS, (m) => m.replace(/\./g, ''));
  const parts = masked.split(/[.!](?=\s|$)|\?(?=\s+[A-Z0-9[]|\s*$)/);
  return parts.filter((p) => p.trim() !== '').length;
}

export function problemFor(shortAnswer) {
  if (typeof shortAnswer !== 'string') return 'missing shortAnswer';
  const text = shortAnswer.trim();
  if (text === '') return 'blank shortAnswer';
  if (text.length > MAX_CHARS) return `${text.length} chars (max ${MAX_CHARS})`;
  const words = text.split(/\s+/).length;
  if (words < MIN_WORDS || words > MAX_WORDS) return `${words} words (must be ${MIN_WORDS}-${MAX_WORDS})`;
  const sentences = countSentences(text);
  if (sentences > MAX_SENTENCES) return `${sentences} sentences (max ${MAX_SENTENCES})`;
  return null;
}

export function check(root) {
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
  return { problems, total };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.argv[2];
  if (!root) {
    console.error('usage: node scripts/check-short-answers.mjs <contentDir>');
    process.exit(2);
  }
  const { problems, total } = check(root);
  if (problems.length) {
    for (const p of problems) console.log(p);
    console.log(`${problems.length} of ${total} cards have an invalid shortAnswer`);
    process.exit(1);
  }
  console.log(`all ${total} cards have a valid shortAnswer`);
}
