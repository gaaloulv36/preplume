import { CardDto, SectionStatsDto } from '../../core/api.models';
import { Sm2State } from './sm2';

const MASTERED_INTERVAL_DAYS = 6;

/** The local calendar day as YYYY-MM-DD. */
export function localToday(now: Date): string {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/** Port of the backend CardStats.Compute. A card is due when unseen or dueDate <= today. */
export function computeStats(
  cards: CardDto[],
  states: Record<string, Sm2State>,
  today: string,
): SectionStatsDto {
  const byId = new Map(Object.entries(states).map(([k, v]) => [k.toLowerCase(), v]));
  let total = 0, reviewed = 0, mastered = 0, due = 0;
  const levels = { junior: 0, mid: 0, senior: 0, olympian: 0 };
  for (const card of cards) {
    total++;
    if (card.level in levels) levels[card.level]++;
    const state = byId.get(card.id.toLowerCase());
    if (state) {
      reviewed++;
      if (state.intervalDays >= MASTERED_INTERVAL_DAYS) mastered++;
      if (state.dueDate <= today) due++;
    } else {
      due++;
    }
  }
  const masteryPercent = total === 0 ? 0 : Math.round((100 * mastered) / total);
  return { cards: total, reviewed, mastered, dueToday: due, masteryPercent, levels };
}
