import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Loading placeholder: N text-like bars, the last one shorter. Announces a busy region. */
@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="skeleton" aria-busy="true" role="status" aria-label="Loading">
      @for (i of rows(); track i; let last = $last) {
        <span class="line" [class.short]="last && rows().length > 1"></span>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .skeleton { display: flex; flex-direction: column; gap: var(--space-3); }
    .line {
      display: block; height: 0.9rem; border-radius: var(--radius-sm);
      background: linear-gradient(90deg, var(--surface-2) 0%, var(--border) 50%, var(--surface-2) 100%);
      background-size: 200% 100%;
      animation: shimmer 1.2s ease-in-out infinite;
    }
    .short { width: 60%; }
    @keyframes shimmer { from { background-position: 100% 0; } to { background-position: -100% 0; } }
    @media (prefers-reduced-motion: reduce) { .line { animation: none; } }
  `,
})
export class SkeletonComponent {
  readonly lines = input(3);
  protected readonly rows = computed(() => Array.from({ length: Math.max(1, Math.floor(this.lines())) }, (_, i) => i));
}
