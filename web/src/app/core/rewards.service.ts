import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { ApiService } from './api.service';
import { RankDto, RewardDto, RewardsDto } from './api.models';

/** The "+N XP" toast. Rewards arriving while it is visible merge into it (xp sums, id stays). */
export interface XpToast {
  xp: number;
  id: number;
  /** Name of the rank just reached, shown on the toast instead of a plain "+N XP". */
  rank?: string;
}

/** XP with thousands separators (en-US, like the rest of the UI copy). */
export const formatXp = (n: number): string => n.toLocaleString('en-US');

/** How long a toast stays up after the last reward (the brief caps it at 2.5 s). */
export const TOAST_MS = 2400;

/**
 * Mythic-rank state for the whole app: the rewards summary (sidebar chip, dashboard hero, Ranks
 * page), the XP toast and the level-up celebration. Pages pass every write response's `reward`
 * to {@link handle}; a missing or null reward is ignored (e.g. the demo build before it mirrors XP).
 */
@Injectable({ providedIn: 'root' })
export class RewardsService {
  private readonly api = inject(ApiService);

  private readonly _state = signal<RewardsDto | null>(null);
  private readonly _error = signal(false);
  private readonly _toast = signal<XpToast | null>(null);
  private readonly _levelUp = signal<RankDto | null>(null);

  /** Latest rewards summary; null until the first successful load. */
  readonly state = this._state.asReadonly();
  /** True when the last refresh failed. Callers only surface it while {@link state} is still null. */
  readonly error = this._error.asReadonly();
  readonly toast = this._toast.asReadonly();
  /** The rank to celebrate, or null when no level-up dialog is open. */
  readonly levelUp = this._levelUp.asReadonly();

  private refreshSub?: Subscription;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private toastSeq = 0;

  /** Reloads the summary; the latest call wins. Failures are quiet (only {@link error} flips). */
  refresh(): void {
    this.refreshSub?.unsubscribe();
    this.refreshSub = this.api.getRewards().subscribe({
      next: s => {
        this._state.set(s);
        this._error.set(false);
      },
      error: () => this._error.set(true),
    });
  }

  handle(reward: RewardDto | null | undefined): void {
    if (!reward) return;
    this.showToast(reward.xpGained, reward.leveledUp ? reward.rank.name : undefined);
    this._state.update(s => (s ? optimistic(s, reward) : s));
    if (reward.leveledUp) this._levelUp.set(reward.rank);
    this.refresh();
  }

  dismissLevelUp(): void {
    this._levelUp.set(null);
  }

  private showToast(xp: number, rank: string | undefined): void {
    const current = this._toast();
    this._toast.set(
      current
        ? { xp: current.xp + xp, id: current.id, rank: rank ?? current.rank }
        : { xp, id: ++this.toastSeq, rank },
    );
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this._toast.set(null), TOAST_MS);
  }
}

/**
 * The summary as it will look after this reward, until the refresh brings the server's numbers.
 * Totals move at once; a rank change waits for the refresh (only the server knows the next rank),
 * and the level-up dialog is covering the screen meanwhile anyway.
 */
function optimistic(s: RewardsDto, r: RewardDto): RewardsDto {
  const todayXp = s.todayXp + r.xpGained;
  const totalXp = Math.max(s.totalXp, r.totalXp);
  const next = s.nextRank;
  const progressPercent =
    r.rank.id === s.rank.id && next
      ? Math.min(100, Math.floor((100 * (totalXp - s.rank.minXp)) / Math.max(1, next.minXp - s.rank.minXp)))
      : s.progressPercent;
  return { ...s, totalXp, todayXp, dailyGoalMet: s.dailyGoalMet || todayXp >= s.dailyGoal, progressPercent };
}
