import { answer, dailyGoal, DAILY_GOAL_XP, lesson, mastered, review, sessionDone, solved, STAR_XP } from './xp-rules';

describe('xp-rules', () => {
  it('pays 0/2/5/5 for reviews, keyed per card per local day', () => {
    expect(review('c1', 'Again', '2026-01-01').xp).toBe(0);
    expect(review('c1', 'Hard', '2026-01-01').xp).toBe(2);
    expect(review('c1', 'Good', '2026-01-01').xp).toBe(5);
    expect(review('c1', 'Easy', '2026-01-01')).toEqual({ key: 'review:c1:2026-01-01', xp: 5, kind: 'review' });
  });

  it('has the fixed amounts and keys for the other actions', () => {
    expect(mastered('c1')).toEqual({ key: 'mastered:c1', xp: 10, kind: 'mastered' });
    expect(solved('p', 'Easy').xp).toBe(40);
    expect(solved('p', 'Medium').xp).toBe(60);
    expect(solved('p', 'Hard')).toEqual({ key: 'solved:p', xp: 90, kind: 'solved' });
    expect(lesson('l1')).toEqual({ key: 'lesson:l1', xp: 25, kind: 'lesson' });
    expect(answer('S1', 'c1')).toEqual({ key: 'answer:s1:c1', xp: 8, kind: 'answer' });
    expect(sessionDone('S1')).toEqual({ key: 'session:s1', xp: 20, kind: 'session' });
    expect(dailyGoal('2026-01-01')).toEqual({ key: 'daily:2026-01-01', xp: 10, kind: 'daily' });
    expect(DAILY_GOAL_XP).toBe(50);
    expect(STAR_XP).toBe(3000);
  });
});
