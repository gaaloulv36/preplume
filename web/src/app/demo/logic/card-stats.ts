import { CardDto, SectionStatsDto } from '../../core/api.models';
import { ReviewState } from './sm2';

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
  states: Record<string, ReviewState>,
  today: string,
): SectionStatsDto {
  let total = 0, reviewed = 0, mastered = 0, due = 0;
  for (const card of cards) {
    total++;
    const state = Object.prototype.hasOwnProperty.call(states, card.id) ? states[card.id] : undefined;
    if (state) {
      reviewed++;
      if (state.intervalDays >= MASTERED_INTERVAL_DAYS) mastered++;
      if (state.dueDate <= today) due++;
    } else {
      due++;
    }
  }
  const masteryPercent = total === 0 ? 0 : Math.round((100 * mastered) / total);
  return { cards: total, reviewed, mastered, dueToday: due, masteryPercent };
}
