import { RankDto } from '../../core/api.models';
import { evaluateRank } from './rank-ladder';

const mins = [0, 150, 400, 800, 1400, 2200, 3300, 4700, 6500, 9000];
const RANKS: RankDto[] = mins.map((minXp, i) => ({
  id: `r${i}`, name: `R${i}`, title: `t${i}`, icon: 'user', lore: 'l', minXp,
}));

describe('evaluateRank', () => {
  it('starts as the first rank at 0 XP with 0 percent', () => {
    const s = evaluateRank(RANKS, 0);
    expect(s.rank.id).toBe('r0');
    expect(s.nextRank?.id).toBe('r1');
    expect(s.progressPercent).toBe(0);
    expect(s.stars).toBe(0);
  });

  it('ranks up exactly at the threshold', () => {
    expect(evaluateRank(RANKS, 149).rank.id).toBe('r0');
    expect(evaluateRank(RANKS, 150).rank.id).toBe('r1');
    expect(evaluateRank(RANKS, 150).progressPercent).toBe(0);
  });

  it('computes progress toward the next rank, rounded down', () => {
    expect(evaluateRank(RANKS, 75).progressPercent).toBe(50);
    expect(evaluateRank(RANKS, 149).progressPercent).toBe(99);
  });

  it('treats negative XP as 0', () => {
    expect(evaluateRank(RANKS, -20).rank.id).toBe('r0');
  });

  it('has no next rank at the top and earns a star per 3000 XP beyond it', () => {
    const top = evaluateRank(RANKS, 9000);
    expect(top.rank.id).toBe('r9');
    expect(top.nextRank).toBeNull();
    expect(top.stars).toBe(0);
    expect(evaluateRank(RANKS, 11999).stars).toBe(0);
    expect(evaluateRank(RANKS, 12000).stars).toBe(1);
    expect(evaluateRank(RANKS, 10500).progressPercent).toBe(50);
    expect(evaluateRank(RANKS, 9000 + 3000 * 4 + 300).stars).toBe(4);
  });

  it('rejects an empty ladder', () => {
    expect(() => evaluateRank([], 5)).toThrow();
  });
});
