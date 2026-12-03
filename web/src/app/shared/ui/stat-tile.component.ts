import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

export type StatTone = 'default' | 'good' | 'warn' | 'accent';

/** KPI tile: tinted icon bubble, small label, large value and an optional hint. */
@Component({
  selector: 'app-stat-tile',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="'tile tone-' + tone()">
      @if (icon(); as name) {
        <span class="bubble"><app-icon [name]="name" [size]="20" /></span>
      }
      <div class="body">
        <div class="label">{{ label() }}</div>
        <div class="value">{{ value() }}</div>
        @if (hint()) {
          <div class="hint">{{ hint() }}</div>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .tile {
      --tone: var(--text-muted);
      display: flex; gap: var(--space-4); align-items: flex-start; height: 100%;
      padding: var(--space-5); background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--radius-lg); box-shadow: var(--shadow-sm);
    }
    .tone-good { --tone: var(--good); }
    .tone-warn { --tone: var(--warn); }
    .tone-accent { --tone: var(--accent); }
    .bubble {
      display: grid; place-items: center; width: 40px; height: 40px; flex: none;
      border-radius: var(--radius-md); color: var(--tone);
      background: color-mix(in srgb, var(--tone) 14%, transparent);
    }
    .body { min-width: 0; }
    .label { color: var(--text-muted); font-size: var(--text-sm); font-weight: 500; }
    .value { font-size: var(--text-2xl); font-weight: 700; letter-spacing: -0.02em; line-height: 1.25; font-variant-numeric: tabular-nums; }
    .hint { margin-top: var(--space-1); color: var(--text-muted); font-size: var(--text-xs); }
  `,
})
export class StatTileComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input<string>();
  readonly hint = input<string>();
  readonly tone = input<StatTone>('default');
}
