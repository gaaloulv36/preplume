import { CardDto } from '../../core/api.models';
import { fillOrder, pickCards, pickCardsAtLevel } from './session-planner';

const card = (id: string, topicId: string): CardDto => ({
  id, topicId, kind: 'Concept', question: id, shortAnswer: 's', answerMarkdown: 'a', tags: [], level: 'junior', dueDate: null,
});
const cards = [card('a1', 'a'), card('a2', 'a'), card('a3', 'a'), card('b1', 'b'), card('b2', 'b')];
const first = () => 0;

describe('pickCards', () => {
  it('round-robins over topics in order', () => {
    expect(pickCards(cards, ['b', 'a'], 4, first).map((c) => c.id)).toEqual(['b1', 'a1', 'b2', 'a2']);
  });

  it('never duplicates and returns all when fewer than requested', () => {
    const picked = pickCards(cards, ['a', 'b'], 50, () => 0.99);
    expect(picked).toHaveLength(5);
    expect(new Set(picked.map((c) => c.id)).size).toBe(5);
  });

  it('skips unknown topics and dedupes topic ids', () => {
    expect(pickCards(cards, ['zzz', 'b', 'B'], 5, first).map((c) => c.id)).toEqual(['b1', 'b2']);
  });
});

describe('pickCardsAtLevel', () => {
  const lv = (id: string, topicId: string, level: CardDto['level']): CardDto => ({ ...card(id, topicId), level });
  const leveled = [
    lv('j1', 'a', 'junior'), lv('j2', 'b', 'junior'),
    lv('m1', 'a', 'mid'), lv('m2', 'b', 'mid'),
    lv('s1', 'a', 'senior'), lv('s2', 'b', 'senior'), lv('s3', 'a', 'senior'),
    lv('o1', 'a', 'olympian'), lv('x1', 'other', 'olympian'),
  ];

  it('orders the fill: same level, nearest lower, then nearest higher', () => {
    expect(fillOrder('junior')).toEqual(['junior', 'mid', 'senior', 'olympian']);
    expect(fillOrder('mid')).toEqual(['mid', 'junior', 'senior', 'olympian']);
    expect(fillOrder('senior')).toEqual(['senior', 'mid', 'olympian', 'junior']);
    expect(fillOrder('olympian')).toEqual(['olympian', 'senior', 'mid', 'junior']);
  });

  it('uses only the chosen level when there are enough cards', () => {
    const r = pickCardsAtLevel(leveled, ['a', 'b'], 3, 'senior', first);
    expect(r.cards.map((c) => c.id).sort()).toEqual(['s1', 's2', 's3']);
    expect(r.levelFilled).toBe(false);
  });

  it('fills from the nearest lower level first and says so', () => {
    const r = pickCardsAtLevel(leveled, ['a', 'b'], 3, 'olympian', first);
    expect(r.cards[0].id).toBe('o1');
    expect(r.cards.slice(1).every((c) => c.level === 'senior')).toBe(true);
    expect(r.levelFilled).toBe(true);
  });

  it('goes to the nearest higher level once the lower ones run out', () => {
    const r = pickCardsAtLevel(leveled, ['a', 'b'], 5, 'mid', first);
    expect(r.cards.map((c) => c.level)).toEqual(['mid', 'mid', 'junior', 'junior', 'senior']);
    expect(r.levelFilled).toBe(true);
  });

  it('a null level behaves exactly like pickCards', () => {
    const r = pickCardsAtLevel(leveled, ['a', 'b'], 4, null, first);
    expect(r.cards.map((c) => c.id)).toEqual(pickCards(leveled, ['a', 'b'], 4, first).map((c) => c.id));
    expect(r.levelFilled).toBe(false);
  });

  it('is not filled when nothing else is available', () => {
    const r = pickCardsAtLevel([lv('s1', 'a', 'senior')], ['a'], 5, 'senior', first);
    expect(r.cards.map((c) => c.id)).toEqual(['s1']);
    expect(r.levelFilled).toBe(false);
  });
});
