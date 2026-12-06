import { CardDto } from '../../core/api.models';

/**
 * Port of the backend SessionPlanner.Pick: round-robin over topicIds in order, taking a random
 * remaining card from each topic. No duplicates; returns fewer than count if cards run out.
 */
export function pickCards(
  cards: CardDto[],
  topicIds: string[],
  count: number,
  random: () => number,
): CardDto[] {
  const seen = new Set<string>();
  const pools: CardDto[][] = [];
  for (const t of topicIds) {
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const pool = cards.filter((c) => c.topicId.toLowerCase() === key);
    if (pool.length > 0) pools.push(pool);
  }

  const picked: CardDto[] = [];
  while (picked.length < count && pools.length > 0) {
    for (const pool of [...pools]) {
      if (picked.length >= count) break;
      const i = Math.floor(random() * pool.length);
      picked.push(pool[i]);
      pool.splice(i, 1);
      if (pool.length === 0) pools.splice(pools.indexOf(pool), 1);
    }
  }
  return picked;
}
