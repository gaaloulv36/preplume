import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/ui/icon.component';

export type NextTone = 'accent' | 'good' | 'warn';

/** One "Up next" action: tinted icon, title, subtitle and an arrow; the whole row is a link. */
@Component({
  selector: 'app-next-row',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="next-row" [routerLink]="link()" [queryParams]="queryParams()" [attr.title]="title()">
      <span [class]="'bubble tone-' + tone()"><app-icon [name]="icon()" [size]="18" /></span>
      <span class="text">
        <span class="title">{{ title() }}</span>
        <span class="sub">{{ sub() }}</span>
      </span>
      <app-icon class="chevron" name="arrow-right" [size]="18" />
    </a>
  `,
  styles: `
    :host { display: block; }
    .next-row {
      display: flex; align-items: center; gap: var(--space-4);
      padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
      border: 1px solid transparent; background: var(--surface-2); color: var(--text); text-decoration: none;
      transition: border-color var(--duration), background-color var(--duration), transform var(--duration);
    }
    .next-row:hover {
      text-decoration: none; transform: translateX(2px);
      border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
      background: color-mix(in srgb, var(--accent) 6%, var(--surface-2));
    }
    .next-row:focus-visible { outline: none; box-shadow: var(--focus-ring); }
    .bubble {
      --tone: var(--accent);
      display: grid; place-items: center; flex: none; width: 36px; height: 36px;
      border-radius: var(--radius-md); color: var(--tone); background: color-mix(in srgb, var(--tone) 14%, transparent);
    }
    .tone-warn { --tone: var(--warn); }
    .tone-good { --tone: var(--good); }
    .text { display: flex; flex-direction: column; min-width: 0; }
    .title { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sub { color: var(--text-muted); font-size: var(--text-sm); }
    .chevron { margin-left: auto; color: var(--text-muted); transition: transform var(--duration), color var(--duration); }
    .next-row:hover .chevron { color: var(--accent); transform: translateX(2px); }
  `,
})
export class NextRowComponent {
  readonly link = input.required<string | unknown[]>();
  readonly queryParams = input<Record<string, string> | undefined>(undefined);
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly sub = input('');
  readonly tone = input<NextTone>('accent');
}
