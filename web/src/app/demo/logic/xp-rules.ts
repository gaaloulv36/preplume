import { Difficulty, ReviewGrade } from '../../core/api.models';

export const DAILY_GOAL_XP = 50;
export const STAR_XP = 3000;

/** A mock-interview answer earns XP only with at least this many characters after trimming. */
export const MIN_ANSWER_CHARS = 20;
/** The finished-session bonus needs at least this many questions, all answered. */
export const MIN_SESSION_QUESTIONS = 3;

export const answerQualifies = (answerText: unknown): boolean =>
  typeof answerText === 'string' && answerText.trim().length >= MIN_ANSWER_CHARS;
export const sessionQualifies = (questionCount: number, answeredCount: number): boolean =>
  questionCount >= MIN_SESSION_QUESTIONS && answeredCount >= questionCount;

export interface XpRule {
  key: string;
  xp: number;
  kind: string;
}

const REVIEW_XP: Record<ReviewGrade, number> = { Again: 0, Hard: 2, Good: 5, Easy: 5 };
const SOLVED_XP: Record<Difficulty, number> = { Easy: 40, Medium: 60, Hard: 90 };

/** Ports of the backend XpRules. `localDay` is YYYY-MM-DD. A key pays at most once. */
export const review = (cardId: string, grade: ReviewGrade, localDay: string): XpRule => ({
  key: `review:${cardId}:${localDay}`,
  xp: REVIEW_XP[grade],
  kind: 'review',
});
export const mastered = (cardId: string): XpRule => ({ key: `mastered:${cardId}`, xp: 10, kind: 'mastered' });
export const solved = (problemId: string, difficulty: Difficulty): XpRule => ({
  key: `solved:${problemId}`,
  xp: SOLVED_XP[difficulty],
  kind: 'solved',
});
export const lesson = (lessonId: string): XpRule => ({ key: `lesson:${lessonId}`, xp: 25, kind: 'lesson' });
export const answer = (sessionId: string, cardId: string): XpRule => ({
  key: `answer:${sessionId.toLowerCase()}:${cardId}`,
  xp: 8,
  kind: 'answer',
});
export const sessionDone = (sessionId: string): XpRule => ({
  key: `session:${sessionId.toLowerCase()}`,
  xp: 20,
  kind: 'session',
});
export const dailyGoal = (localDay: string): XpRule => ({ key: `daily:${localDay}`, xp: 10, kind: 'daily' });
