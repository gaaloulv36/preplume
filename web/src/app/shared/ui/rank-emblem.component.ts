import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent } from './icon.component';

/**
 * A rank's icon in a round medallion with a gradient rim. Decorative: the rank name is always
 * rendered next to it. `glow` adds a soft halo (hero, level-up); `locked` dims it (Ranks page).
 */
@Component({
  selector: 'app-rank-emblem',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <span
      class="medallion"
      [class.locked]="locked()"
      [class.glow]="glow()"
      [style.width.px]="size()"
      [style.height.px]="size()"
      [style.--emblem-size]="size() + 'px'"
    >
      <app-icon [name]="icon()" [size]="iconSize()" [strokeWidth]="size() >= 64 ? 1.6 : 2" />
    </span>
  `,
  styles: `
    :host { display: inline-flex; flex: none; line-height: 0; }
    .medallion {
      position: relative;
      display: grid;
      place-items: center;
      border-radius: 50%;
      border: max(2px, calc(var(--emblem-size) * 0.04)) solid transparent;
      color: var(--accent);
      background:
        radial-gradient(circle at 32% 26%, color-mix(in srgb, var(--accent) 32%, var(--surface)) 0%, var(--surface-2) 72%) padding-box,
        var(--accent-gradient) border-box;
      box-shadow:
        inset 0 1px 0 color-mix(in srgb, var(--text) 10%, transparent),
        var(--shadow-sm);
    }
    .glow {
      box-shadow:
        inset 0 1px 0 color-mix(in srgb, var(--text) 10%, transparent),
        0 0 0 calc(var(--emblem-size) * 0.08) color-mix(in srgb, var(--accent) 12%, transparent),
        0 0 calc(var(--emblem-size) * 0.45) color-mix(in srgb, var(--accent) 38%, transparent);
    }
    .locked {
      color: var(--text-muted);
      background:
        linear-gradient(var(--surface-2), var(--surface-2)) padding-box,
        linear-gradient(var(--border), var(--border)) border-box;
      box-shadow: none;
    }
    @media (forced-colors: active) {
      .medallion { border-color: CanvasText; }
    }
  `,
})
export class RankEmblemComponent {
  readonly icon = input.required<string>();
  readonly size = input(40);
  readonly locked = input(false);
  readonly glow = input(false);

  protected readonly iconSize = computed(() => Math.round(this.size() * 0.46));
}
