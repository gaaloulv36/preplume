import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CardLevel } from '../../core/api.models';
import { IconComponent } from './icon.component';

export const LEVEL_LABELS: Record<CardLevel, string> = {
  junior: 'Junior',
  mid: 'Mid-level',
  senior: 'Senior',
  olympian: 'Olympian',
};

/**
 * A card's interview level. Junior, Mid-level and Senior are quiet chips; Olympian, the "god level"
 * tier, borrows the Ranks palette (gold rim over the accent, Zeus's bolt).
 */
@Component({
  selector: 'app-level-badge',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="'level ' + level()" [attr.data-level]="level()" [attr.title]="'Interview level: ' + label()">
      @if (level() === 'olympian') { <app-icon name="zap" [size]="12" [strokeWidth]="2.4" /> }
      {{ label() }}
    </span>
  `,
  styles: `
    :host { display: inline-flex; }
    .level {
      --tone: var(--text-muted);
      display: inline-flex; align-items: center; gap: 3px;
      padding: 1px var(--space-2); border-radius: 999px;
      font-size: var(--text-xs); font-weight: 600; line-height: 1.5; white-space: nowrap;
      color: var(--tone); background: color-mix(in srgb, var(--tone) 9%, transparent);
      border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
    }
    .mid { --tone: var(--accent-2); }
    .senior { --tone: var(--accent); }
    .olympian {
      color: var(--mythic);
      background:
        linear-gradient(135deg, color-mix(in srgb, var(--mythic) 20%, transparent), color-mix(in srgb, var(--accent) 16%, transparent));
      border-color: color-mix(in srgb, var(--mythic) 55%, transparent);
      box-shadow: 0 0 10px -2px color-mix(in srgb, var(--mythic) 45%, transparent);
      letter-spacing: 0.02em;
    }
    @media (forced-colors: active) {
      .level { border-color: CanvasText; }
    }
  `,
})
export class LevelBadgeComponent {
  readonly level = input.required<CardLevel>();
  protected readonly label = computed(() => LEVEL_LABELS[this.level()] ?? this.level());
}
