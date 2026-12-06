import { ReviewGrade } from '../../core/api.models';

export type ReviewState = {
  cardId: string;
  easeFactor: number;
  repetitions: number;
  intervalDays: number;
  /** YYYY-MM-DD */
  dueDate: string;
};

const MIN_EASE_FACTOR = 1.3;
const QUALITY: Record<ReviewGrade, number> = { Again: 0, Hard: 3, Good: 4, Easy: 5 };

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function newState(cardId: string, today: string): ReviewState {
  return { cardId, easeFactor: 2.5, repetitions: 0, intervalDays: 0, dueDate: today };
}

/** Port of the backend Sm2.Apply (grade values Again=0, Hard=3, Good=4, Easy=5). */
export function applySm2(s: ReviewState, grade: ReviewGrade, today: string): ReviewState {
  const q = QUALITY[grade];
  let repetitions: number;
  let intervalDays: number;
  if (q < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    intervalDays =
      s.repetitions === 0 ? 1 : s.repetitions === 1 ? 6 : Math.round(s.intervalDays * s.easeFactor);
    repetitions = s.repetitions + 1;
  }
  const easeFactor = Math.max(MIN_EASE_FACTOR, s.easeFactor + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  return { cardId: s.cardId, easeFactor, repetitions, intervalDays, dueDate: addDays(today, intervalDays) };
}
