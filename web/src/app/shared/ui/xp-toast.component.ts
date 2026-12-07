import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RewardsService } from '../../core/rewards.service';
import { IconComponent } from './icon.component';

/**
 * Global "+N XP" toast, bottom-right. The live region is always present so screen readers
 * announce each toast; merged rewards update the number in place without re-animating.
 */
@Component({
  selector: 'app-xp-toast',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="region" role="status" aria-live="polite" aria-atomic="true">
      @for (t of current(); track t.id) {
        <div class="toast" [class.rank-up]="!!t.rank">
          <span class="spark"><app-icon [name]="t.rank ? 'trophy' : 'sparkles'" [size]="16" /></span>
          <span class="xp">+{{ t.xp }} XP</span>
          @if (t.rank) {
            <span class="rank">Now {{ t.rank }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .region {
      position: fixed;
      right: var(--space-6);
      bottom: var(--space-6);
      z-index: 80; /* above the level-up overlay, so the rank toast stays readable */
      pointer-events: none;
    }
    .toast {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-4) var(--space-2) var(--space-2);
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--border));
      background: color-mix(in srgb, var(--surface) 92%, var(--accent));
      box-shadow: var(--shadow-md);
      color: var(--text);
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      animation: toast-in 180ms ease-out;
    }
    .spark {
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--accent-gradient);
      color: var(--accent-contrast);
    }
    .xp { letter-spacing: -0.01em; }
    .rank { color: var(--text-muted); font-weight: 500; }
    .rank-up { border-color: color-mix(in srgb, var(--warn) 45%, var(--border)); }
    .rank-up .spark { background: var(--warn); }
    @keyframes toast-in {
      from { opacity: 0; transform: translateY(8px) scale(0.98); }
      to { opacity: 1; transform: none; }
    }
    @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
    @media (max-width: 900px) { .region { right: var(--space-4); bottom: var(--space-4); } }
  `,
})
export class XpToastComponent {
  private readonly rewards = inject(RewardsService);
  /** Zero or one toast, as a list so a new toast id re-creates (and re-animates) the pill. */
  protected readonly current = computed(() => {
    const t = this.rewards.toast();
    return t ? [t] : [];
  });
}
