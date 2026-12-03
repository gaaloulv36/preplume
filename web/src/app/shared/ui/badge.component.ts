import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone = 'default' | 'accent' | 'good' | 'warn' | 'bad';

/** Small pill label, tinted by tone. */
@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'badge tone-' + tone()"><ng-content /></span>`,
  styles: `
    :host { display: inline-flex; }
    .badge {
      --tone: var(--text-muted);
      display: inline-flex; align-items: center; gap: var(--space-1);
      padding: 2px var(--space-2); border-radius: 999px;
      font-size: var(--text-xs); font-weight: 600; line-height: 1.5; white-space: nowrap;
      color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent);
      border: 1px solid color-mix(in srgb, var(--tone) 28%, transparent);
    }
    .tone-accent { --tone: var(--accent); }
    .tone-good { --tone: var(--good); }
    .tone-warn { --tone: var(--warn); }
    .tone-bad { --tone: var(--bad); }
  `,
})
export class BadgeComponent {
  readonly tone = input<BadgeTone>('default');
}
