import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { RankDto } from '../../core/api.models';
import { RewardsService, formatXp } from '../../core/rewards.service';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { RankEmblemComponent } from '../../shared/ui/rank-emblem.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

type RankStatus = 'current' | 'reached' | 'locked' | 'unknown';

interface LadderItem {
  rank: RankDto;
  status: RankStatus;
  /** XP still needed for a locked rank. */
  toGo: number;
}

/**
 * The full mythic ladder as a vertical timeline, Zeus at the top (you climb towards Olympus).
 * Reached ranks are lit, the current one is marked, locked ones are dimmed with the XP still
 * needed. Beside it: the current rank's progress and the recent XP events.
 */
@Component({
  selector: 'app-ranks',
  imports: [
    DatePipe, PageHeaderComponent, EmptyStateComponent, SkeletonComponent, BadgeComponent, IconComponent,
    ProgressBarComponent, RankEmblemComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Ranks" subtitle="Climb from Mortal to Zeus by actually learning. Ranks never go down." />

    @if (summary(); as s) {
      <section class="current card" aria-label="Your rank">
        <app-rank-emblem [icon]="s.rank.icon" [size]="64" [glow]="true" />
        <div class="current-main">
          <p class="current-line">
            <span class="current-name">{{ s.rank.name }}{{ s.stars > 0 ? ' ★' + s.stars : '' }}</span>
            <span class="muted">{{ s.rank.title }}</span>
          </p>
          <app-progress-bar [percent]="s.progressPercent" [label]="s.barLabel" />
          <p class="current-xp">
            <span class="total">{{ s.total }} XP</span>
            <span class="muted">{{ s.hint }}</span>
          </p>
        </div>
      </section>
    }

    <div class="layout">
      <section class="ladder-panel" aria-labelledby="ladder-title">
        <h2 id="ladder-title" class="visually-hidden">The ladder</h2>
        @if (ladderState() === undefined) {
          <div class="card"><app-skeleton [lines]="6" /></div>
        } @else if (ladderState()!.error) {
          <app-empty-state icon="triangle-alert" title="Could not load the ranks" message="Is the backend running on :5080?" />
        } @else {
          @if (rewards.error() && !rewards.state()) {
            <p class="muted note">Your XP could not be loaded, so the ladder is shown without your progress.</p>
          }
          <ol class="ladder">
            @for (item of ladder(); track item.rank.id) {
              <li
                class="rank"
                [class.current]="item.status === 'current'"
                [class.reached]="item.status === 'reached'"
                [class.locked]="item.status === 'locked'"
                [attr.aria-current]="item.status === 'current' ? 'step' : null"
              >
                <app-rank-emblem class="node" [icon]="item.rank.icon" [size]="item.status === 'current' ? 56 : 44"
                  [locked]="item.status === 'locked'" [glow]="item.status === 'current'" />
                <div class="body">
                  <div class="head">
                    <span class="name">{{ item.rank.name }}</span>
                    <span class="title">{{ item.rank.title }}</span>
                    <span class="status">
                      @switch (item.status) {
                        @case ('current') { <app-badge tone="accent">You are here</app-badge> }
                        @case ('reached') { <span class="reached-mark"><app-icon name="check" [size]="14" /> Reached</span> }
                        @case ('locked') { <span class="to-go"><app-icon name="lock" [size]="13" /> {{ fmt(item.toGo) }} XP to go</span> }
                      }
                    </span>
                  </div>
                  <p class="threshold">{{ item.rank.minXp === 0 ? 'Where everyone starts' : 'From ' + fmt(item.rank.minXp) + ' XP' }}</p>
                  <p class="lore">{{ item.rank.lore }}</p>
                </div>
              </li>
            }
          </ol>
        }
      </section>

      <aside class="recent card" aria-labelledby="recent-title">
        <h2 id="recent-title"><app-icon name="history" [size]="18" /> Recent XP</h2>
        @if (rewards.state(); as s) {
          @if (s.recent.length === 0) {
            <p class="muted">No XP yet. Review a card, solve a problem or finish a lesson to start climbing.</p>
          } @else {
            <ul>
              @for (e of s.recent; track $index) {
                <li>
                  <span class="label">{{ e.label }}</span>
                  <span class="xp">+{{ e.xp }} XP</span>
                  <span class="when">{{ e.occurredUtc | date: 'd MMM, HH:mm' }}</span>
                </li>
              }
            </ul>
          }
          <p class="today muted">Today: {{ s.todayXp }} / {{ s.dailyGoal }} XP{{ s.dailyGoalMet ? ' · daily goal met' : '' }}</p>
        } @else if (rewards.error()) {
          <p class="muted">Unavailable right now.</p>
        } @else {
          <app-skeleton [lines]="4" />
        }
      </aside>
    </div>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    h2 {
      display: flex; align-items: center; gap: var(--space-2);
      margin: 0 0 var(--space-4); font-size: var(--text-lg); font-weight: 650;
      app-icon { color: var(--accent); }
    }
    p { margin: 0; }

    .current {
      display: flex; align-items: center; gap: var(--space-5); margin-bottom: var(--space-6);
      background:
        radial-gradient(120% 160% at 0% 0%, color-mix(in srgb, var(--accent) 16%, transparent) 0%, transparent 55%),
        var(--surface);
    }
    .current-main { flex: 1; min-width: 0; }
    .current-line { display: flex; align-items: baseline; flex-wrap: wrap; column-gap: var(--space-3); margin-bottom: var(--space-3); }
    .current-name { font-size: var(--text-xl); font-weight: 750; letter-spacing: -0.02em; }
    .current-xp { display: flex; justify-content: space-between; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-2); font-size: var(--text-sm); }
    .total { font-weight: 650; font-variant-numeric: tabular-nums; }

    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: var(--space-6); align-items: start; }
    @container (max-width: 820px) { .layout { grid-template-columns: minmax(0, 1fr); } }
    .note { margin-bottom: var(--space-4); }

    /* Timeline: one rail behind the emblems. */
    .ladder { position: relative; list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
    .ladder::before {
      content: ''; position: absolute; left: 27px; top: 28px; bottom: 28px; width: 2px;
      background: linear-gradient(to bottom, var(--border), color-mix(in srgb, var(--accent) 55%, var(--border)));
    }
    .rank {
      position: relative; display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: var(--space-4);
      padding: var(--space-3) var(--space-4) var(--space-3) 0; border-radius: var(--radius-lg);
      border: 1px solid transparent;
    }
    .node { justify-self: center; align-self: start; margin-top: 2px; }
    .head { display: flex; align-items: baseline; flex-wrap: wrap; column-gap: var(--space-3); row-gap: var(--space-1); }
    .name { font-weight: 700; font-size: var(--text-lg); letter-spacing: -0.01em; }
    .title { color: var(--text-muted); }
    .status { margin-left: auto; font-size: var(--text-sm); }
    .reached-mark { display: inline-flex; align-items: center; gap: 4px; color: var(--good); font-weight: 600; }
    .to-go { display: inline-flex; align-items: center; gap: 4px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
    .threshold { color: var(--text-muted); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; margin-top: 2px; }
    .lore { margin-top: var(--space-2); color: var(--text-muted); line-height: 1.6; max-width: 65ch; }
    .rank.reached .lore { color: var(--text); }
    /* Dim only the heading (and the emblem via [locked]); lore and thresholds stay at full muted contrast (AA). */
    .rank.locked .name { opacity: 0.7; }
    .rank.current {
      background: color-mix(in srgb, var(--accent) 9%, var(--surface));
      border-color: color-mix(in srgb, var(--accent) 40%, var(--border));
      box-shadow: var(--shadow-sm);
      .node { margin-top: 0; }
      .lore { color: var(--text); }
    }

    .recent ul { list-style: none; margin: 0 0 var(--space-4); padding: 0; display: grid; gap: var(--space-1); }
    .recent li {
      display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--space-3);
      padding: var(--space-2) 0; border-bottom: 1px solid var(--border);
      &:last-child { border-bottom: 0; }
    }
    .recent .label { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .recent .xp { color: var(--good); font-weight: 700; font-variant-numeric: tabular-nums; }
    .recent .when { grid-column: 1 / -1; color: var(--text-muted); font-size: var(--text-xs); }
    .today { font-size: var(--text-sm); }
  `,
})
export class RanksComponent {
  private readonly api = inject(ApiService);
  protected readonly rewards = inject(RewardsService);
  protected readonly fmt = formatXp;

  protected readonly ladderState = toSignal(
    this.api.getRanks().pipe(
      map(data => ({ data, error: false })),
      catchError(() => of({ data: [] as RankDto[], error: true })),
    ),
  );

  /** Highest rank first. */
  protected readonly ladder = computed<LadderItem[]>(() => {
    const ranks = [...(this.ladderState()?.data ?? [])].sort((a, b) => b.minXp - a.minXp);
    const s = this.rewards.state();
    return ranks.map(rank => {
      if (!s) return { rank, status: 'unknown', toGo: 0 };
      const status: RankStatus = rank.id === s.rank.id ? 'current' : s.totalXp >= rank.minXp ? 'reached' : 'locked';
      return { rank, status, toGo: Math.max(0, rank.minXp - s.totalXp) };
    });
  });

  protected readonly summary = computed(() => {
    const s = this.rewards.state();
    if (!s) return null;
    const next = s.nextRank;
    return {
      rank: s.rank,
      stars: s.stars,
      progressPercent: s.progressPercent,
      total: formatXp(s.totalXp),
      hint: next ? `${formatXp(next.minXp - s.totalXp)} XP to ${next.name}` : `${s.progressPercent}% to ★${s.stars + 1}`,
      barLabel: next ? `Progress to ${next.name}` : `Progress to star ${s.stars + 1}`,
    };
  });

  constructor() {
    this.rewards.refresh();
  }
}
