import { CARD_LEVELS, CardDto, CardLevel } from '../../core/api.models';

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

/** Port of SessionPlanner.FillOrder: the level, then by distance, nearest lower before nearest higher. */
export function fillOrder(level: CardLevel): CardLevel[] {
  const i = CARD_LEVELS.indexOf(level);
  const order: CardLevel[] = [level];
  for (let d = 1; d < CARD_LEVELS.length; d++) {
    if (i - d >= 0) order.push(CARD_LEVELS[i - d]);
    if (i + d < CARD_LEVELS.length) order.push(CARD_LEVELS[i + d]);
  }
  return order;
}

/**
 * Port of SessionPlanner.PickAtLevel: cards at `level` first, then filled in fillOrder. A null level is
 * Mixed and exactly pickCards. levelFilled is true when another level contributed cards.
 */
export function pickCardsAtLevel(
  cards: CardDto[],
  topicIds: string[],
  count: number,
  level: CardLevel | null,
  random: () => number,
): { cards: CardDto[]; levelFilled: boolean } {
  if (level === null) return { cards: pickCards(cards, topicIds, count, random), levelFilled: false };
  const picked: CardDto[] = [];
  let levelFilled = false;
  for (const l of fillOrder(level)) {
    const remaining = count - picked.length;
    if (remaining <= 0) break;
    const more = pickCards(cards.filter((c) => c.level === l), topicIds, remaining, random);
    if (more.length > 0 && l !== level) levelFilled = true;
    picked.push(...more);
  }
  return { cards: picked, levelFilled };
}
