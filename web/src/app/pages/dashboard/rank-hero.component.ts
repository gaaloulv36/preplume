import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RewardsService, formatXp as xp } from '../../core/rewards.service';
import { IconComponent } from '../../shared/ui/icon.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { ProgressRingComponent } from '../../shared/ui/progress-ring.component';
import { RankEmblemComponent } from '../../shared/ui/rank-emblem.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

/**
 * Dashboard rank hero: emblem, rank, XP bar to the next rank (or Zeus stars) and the daily goal
 * ring. It loads on its own and degrades on its own: a skeleton while loading, a quiet line when
 * the rewards API fails, and it never blocks the rest of the dashboard.
 */
@Component({
  selector: 'app-rank-hero',
  imports: [RouterLink, IconComponent, ProgressBarComponent, ProgressRingComponent, RankEmblemComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (view(); as v) {
      <div class="rank-hero">
        <a class="emblem-link" routerLink="/ranks" [attr.aria-label]="'Your rank: ' + v.rank.name + '. View all ranks'">
          <app-rank-emblem [icon]="v.rank.icon" [size]="76" [glow]="true" />
        </a>
        <div class="rank-main">
          <p class="eyebrow">Your rank</p>
          <p class="rank-line">
            <span class="rank-name">{{ v.rank.name }}</span>
            <span class="rank-title">{{ v.rank.title }}</span>
          </p>
          <app-progress-bar [percent]="v.progressPercent" [label]="v.barLabel" />
          <p class="xp-line">
            <span class="xp-count">{{ v.count }}</span>
            <span class="xp-next">{{ v.nextHint }}</span>
          </p>
        </div>
        <div class="daily" [class.met]="v.goalMet">
          <app-progress-ring
            [percent]="v.goalPercent"
            [size]="76"
            [stroke]="7"
            [tone]="v.goalMet ? 'good' : 'accent'"
            [label]="v.todayXp + '/' + v.dailyGoal"
            [labelSize]="v.ringLabelSize"
          />
          <span class="daily-caption">
            @if (v.goalMet) { <app-icon name="circle-check" [size]="14" /> Goal met } @else { Daily goal }
          </span>
        </div>
        <a class="see-ranks" routerLink="/ranks">All ranks <app-icon name="chevron-right" [size]="16" /></a>
      </div>
    } @else if (rewards.error()) {
      <p class="fallback muted"><app-icon name="trophy" [size]="16" /> Your rank will show up here once the rewards service is reachable.</p>
    } @else {
      <div class="loading"><app-skeleton [lines]="2" /></div>
    }
  `,
  styles: `
    :host { display: block; }
    .rank-hero {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      grid-template-areas: 'emblem main daily' 'emblem main link';
      align-items: center;
      column-gap: var(--space-5);
      row-gap: var(--space-1);
    }
    .emblem-link { grid-area: emblem; border-radius: 50%; line-height: 0; }
    .rank-main { grid-area: main; min-width: 0; }
    .daily { grid-area: daily; display: flex; flex-direction: column; align-items: center; gap: var(--space-1); }
    .see-ranks {
      grid-area: link; justify-self: center;
      display: inline-flex; align-items: center; gap: 2px;
      font-size: var(--text-sm); font-weight: 600; color: var(--text-muted);
      transition: color var(--duration);
      &:hover { color: var(--accent); text-decoration: none; }
    }
    .eyebrow {
      margin: 0; color: var(--text-muted); font-size: var(--text-xs); font-weight: 600;
      letter-spacing: 0.06em; text-transform: uppercase;
    }
    .rank-line { display: flex; align-items: baseline; flex-wrap: wrap; column-gap: var(--space-3); margin: 0 0 var(--space-3); }
    .rank-name { font-size: var(--text-xl); font-weight: 750; letter-spacing: -0.02em; }
    .rank-title { color: var(--text-muted); }
    .xp-line {
      display: flex; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap;
      margin: var(--space-2) 0 0; font-size: var(--text-sm);
    }
    .xp-count { font-weight: 650; font-variant-numeric: tabular-nums; }
    .xp-next { color: var(--text-muted); }
    .daily-caption {
      display: inline-flex; align-items: center; gap: 4px;
      color: var(--text-muted); font-size: var(--text-xs); font-weight: 600;
    }
    .daily.met .daily-caption { color: var(--good); }
    .fallback { display: flex; align-items: center; gap: var(--space-2); margin: 0; font-size: var(--text-sm); }
    .loading { max-width: 420px; }
    @container (max-width: 560px) {
      .rank-hero {
        grid-template-columns: auto minmax(0, 1fr);
        grid-template-areas: 'emblem main' 'daily link';
        row-gap: var(--space-4);
      }
      .daily { flex-direction: row; justify-self: start; }
      .see-ranks { justify-self: end; }
    }
  `,
})
export class RankHeroComponent {
  protected readonly rewards = inject(RewardsService);

  protected readonly view = computed(() => {
    const s = this.rewards.state();
    if (!s) return null;
    const next = s.nextRank;
    return {
      rank: s.rank,
      stars: s.stars,
      progressPercent: s.progressPercent,
      count: next ? `${xp(s.totalXp)} / ${xp(next.minXp)} XP` : `${s.rank.name}${s.stars > 0 ? ' ★' + s.stars : ''} · ${xp(s.totalXp)} XP`,
      nextHint: next ? `${xp(next.minXp - s.totalXp)} XP to ${next.name}` : `${s.progressPercent}% to ★${s.stars + 1}`,
      barLabel: next ? `Progress to ${next.name}` : `Progress to star ${s.stars + 1}`,
      todayXp: s.todayXp,
      dailyGoal: s.dailyGoal,
      goalMet: s.dailyGoalMet,
      // "20/50" fits at 24% of the ring; longer labels like "395/50" shrink to stay inside it.
      ringLabelSize: Math.min(18, Math.floor(88 / Math.max(5, `${s.todayXp}/${s.dailyGoal}`.length))),
      goalPercent: s.dailyGoal > 0 ? (100 * s.todayXp) / s.dailyGoal : 0,
    };
  });

  constructor() {
    this.rewards.refresh(); // fresh today-XP every time the dashboard opens
  }
}
