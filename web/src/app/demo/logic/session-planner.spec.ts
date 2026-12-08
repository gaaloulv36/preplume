import { CardDto } from '../../core/api.models';
import { pickCards } from './session-planner';

const card = (id: string, topicId: string): CardDto => ({
  id, topicId, kind: 'Concept', question: id, shortAnswer: 's', answerMarkdown: 'a', tags: [], difficulty: 'Easy', dueDate: null,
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
