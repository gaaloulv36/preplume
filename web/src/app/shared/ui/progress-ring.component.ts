import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { clampPercent } from './percent';

export type RingTone = 'accent' | 'good' | 'warn';

/** Circular progress (SVG). The arc starts at 12 o'clock and grows clockwise. */
@Component({
  selector: 'app-progress-ring',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      role="img"
      [attr.aria-label]="value() + '%'"
      [attr.width]="size()"
      [attr.height]="size()"
      [attr.viewBox]="'0 0 ' + size() + ' ' + size()"
      [class]="'tone-' + tone()"
    >
      <circle class="track" [attr.cx]="center()" [attr.cy]="center()" [attr.r]="radius()" [attr.stroke-width]="stroke()" />
      <circle
        class="value"
        [attr.cx]="center()"
        [attr.cy]="center()"
        [attr.r]="radius()"
        [attr.stroke-width]="stroke()"
        [attr.stroke-dasharray]="circumference()"
        [attr.stroke-dashoffset]="offset()"
        [attr.transform]="'rotate(-90 ' + center() + ' ' + center() + ')'"
      />
    </svg>
    <span class="ring-label" aria-hidden="true" [style.font-size.px]="labelSize() ?? size() * 0.24">{{ label() ?? value() + '%' }}</span>
  `,
  styles: `
    :host { position: relative; display: inline-grid; place-items: center; flex: none; }
    svg { display: block; }
    circle { fill: none; }
    .track { stroke: var(--surface-2); }
    .value { stroke: var(--accent); stroke-linecap: round; transition: stroke-dashoffset var(--duration) ease-out; }
    .tone-good .value { stroke: var(--good); }
    .tone-warn .value { stroke: var(--warn); }
    .ring-label { position: absolute; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  `,
})
export class ProgressRingComponent {
  readonly percent = input.required<number>();
  readonly size = input(64);
  readonly stroke = input(6);
  readonly label = input<string>();
  /** Label font size in px; defaults to 24% of the ring. Shrink it for long labels. */
  readonly labelSize = input<number>();
  readonly tone = input<RingTone>('accent');

  protected readonly value = computed(() => clampPercent(this.percent()));
  protected readonly center = computed(() => this.size() / 2);
  protected readonly radius = computed(() => Math.max(0, (this.size() - this.stroke()) / 2));
  protected readonly circumference = computed(() => 2 * Math.PI * this.radius());
  protected readonly offset = computed(() => this.circumference() * (1 - this.value() / 100));
}
