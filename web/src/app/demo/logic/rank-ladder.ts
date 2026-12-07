import { RankDto } from '../../core/api.models';
import { STAR_XP } from './xp-rules';

export interface RankStatus {
  rank: RankDto;
  nextRank: RankDto | null;
  stars: number;
  progressPercent: number;
}

/** Port of the backend RankLadder.Evaluate. `ranks` must be ascending by minXp and non-empty. */
export function evaluateRank(ranks: readonly RankDto[], totalXp: number): RankStatus {
  if (ranks.length === 0) throw new Error('At least one rank is required.');
  const xp = Math.max(0, totalXp);

  let index = 0;
  for (let i = 0; i < ranks.length; i++) if (ranks[i].minXp <= xp) index = i;
  const rank = ranks[index];

  if (index === ranks.length - 1) {
    const beyond = xp - rank.minXp;
    return {
      rank,
      nextRank: null,
      stars: Math.floor(beyond / STAR_XP),
      progressPercent: Math.floor((100 * (beyond % STAR_XP)) / STAR_XP),
    };
  }
  const nextRank = ranks[index + 1];
  return {
    rank,
    nextRank,
    stars: 0,
    progressPercent: Math.floor((100 * (xp - rank.minXp)) / (nextRank.minXp - rank.minXp)),
  };
}
