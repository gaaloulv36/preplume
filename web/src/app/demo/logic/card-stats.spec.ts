import { CardDto } from '../../core/api.models';
import { computeStats, localToday } from './card-stats';
import { Sm2State } from './sm2';

const card = (id: string): CardDto => ({
  id, topicId: 't', kind: 'Concept', question: id, shortAnswer: 's', answerMarkdown: 'a', tags: [], level: 'junior', dueDate: null,
});
const st = (cardId: string, intervalDays: number, dueDate: string): Sm2State => ({
  cardId, easeFactor: 2.5, repetitions: 1, intervalDays, dueDate,
});

describe('computeStats', () => {
  it('counts mastered at interval >= 6, unseen as due', () => {
    const s = computeStats(
      [card('a'), card('b'), card('c'), card('d')],
      { a: st('a', 6, '2026-02-01'), b: st('b', 5, '2026-01-01') },
      '2026-01-10',
    );
    expect(s).toEqual({
      cards: 4, reviewed: 2, mastered: 1, dueToday: 3, masteryPercent: 25,
      levels: { junior: 4, mid: 0, senior: 0, olympian: 0 },
    });
  });

  it('due when dueDate equals today', () => {
    expect(computeStats([card('a')], { a: st('a', 1, '2026-01-10') }, '2026-01-10').dueToday).toBe(1);
  });

  it('gives 0% for no cards', () => {
    expect(computeStats([], {}, '2026-01-10')).toEqual({
      cards: 0, reviewed: 0, mastered: 0, dueToday: 0, masteryPercent: 0,
      levels: { junior: 0, mid: 0, senior: 0, olympian: 0 },
    });
  });
});

describe('computeStats levels', () => {
  it('counts the level mix', () => {
    const mk = (id: string, level: CardDto['level']): CardDto => ({ ...card(id), level });
    const s = computeStats([mk('a', 'mid'), mk('b', 'olympian'), mk('c', 'mid'), mk('d', 'senior')], {}, '2026-01-10');
    expect(s.levels).toEqual({ junior: 0, mid: 2, senior: 1, olympian: 1 });
  });
});

describe('computeStats case', () => {
  it('looks up states case-insensitively', () => {
    expect(computeStats([card('Abc')], { abc: st('abc', 6, '2026-02-01') }, '2026-01-10').reviewed).toBe(1);
  });
});

describe('localToday', () => {
  it('formats local date', () => {
    expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
