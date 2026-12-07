// Test data for the rewards UI (imported by specs only; tree-shaken from the app bundle).
import { RankDto, RewardDto, RewardsDto } from './api.models';

const LADDER: [string, string, number, string][] = [
  ['mortal', 'Mortal', 0, 'user'],
  ['hero', 'Hero', 150, 'shield'],
  ['demigod', 'Demigod', 400, 'swords'],
  ['hermes', 'Hermes', 800, 'feather'],
  ['hephaestus', 'Hephaestus', 1400, 'hammer'],
  ['apollo', 'Apollo', 2200, 'sun'],
  ['artemis', 'Artemis', 3300, 'crosshair'],
  ['poseidon', 'Poseidon', 4700, 'waves'],
  ['athena', 'Athena', 6500, 'brain'],
  ['zeus', 'Zeus', 9000, 'zap'],
];

export const RANKS: RankDto[] = LADDER.map(([id, name, minXp, icon]) => ({
  id,
  name,
  title: `${name} title`,
  icon,
  lore: `${name} lore.`,
  minXp,
}));

export const rankById = (id: string): RankDto => RANKS.find(r => r.id === id)!;

export const rewardsState = (over: Partial<RewardsDto> = {}): RewardsDto => ({
  totalXp: 180,
  todayXp: 20,
  dailyGoal: 50,
  dailyGoalMet: false,
  rank: rankById('hero'),
  nextRank: rankById('demigod'),
  progressPercent: 12,
  stars: 0,
  recent: [
    { kind: 'review', xp: 5, occurredUtc: '2026-12-06T09:00:00Z', label: 'Reviewed a card' },
    { kind: 'lesson', xp: 25, occurredUtc: '2026-12-05T09:00:00Z', label: 'Completed a lesson' },
  ],
  ...over,
});

export const reward = (over: Partial<RewardDto> = {}): RewardDto => ({
  xpGained: 5,
  totalXp: 185,
  leveledUp: false,
  rank: rankById('hero'),
  ...over,
});
