import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { clampPercent } from './percent';

export type BarTone = 'accent' | 'good' | 'warn' | 'bad';

/** Horizontal progress bar with progressbar semantics. */
@Component({
  selector: 'app-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      [class]="'track tone-' + tone()"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      [attr.aria-valuenow]="value()"
      [attr.aria-label]="label()"
    >
      <div class="fill" [style.width.%]="value()"></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .track { --tone: var(--accent); height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
    .tone-good { --tone: var(--good); }
    .tone-warn { --tone: var(--warn); }
    .tone-bad { --tone: var(--bad); }
    .fill { height: 100%; border-radius: inherit; background: var(--tone); transition: width var(--duration) ease-out; }
  `,
})
export class ProgressBarComponent {
  readonly percent = input.required<number>();
  readonly tone = input<BarTone>('accent');
  readonly label = input<string>();

  protected readonly value = computed(() => clampPercent(this.percent()));
}
