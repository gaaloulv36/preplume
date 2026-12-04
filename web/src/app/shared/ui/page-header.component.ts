import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Page title block: h1, optional subtitle, and an actions slot aligned to the right. */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // `title` is a component input; stop a static title="..." attribute from also showing as a native tooltip.
  host: { '[attr.title]': 'null' },
  template: `
    <header class="page-header">
      <div class="text">
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p class="subtitle">{{ subtitle() }}</p>
        }
      </div>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: `
    :host { display: block; margin-bottom: var(--space-6); }
    .page-header { display: flex; align-items: flex-end; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
    h1 { margin: 0; font-size: var(--text-2xl); font-weight: 700; letter-spacing: -0.02em; line-height: 1.2; }
    .subtitle { margin: var(--space-1) 0 0; color: var(--text-muted); max-width: 65ch; }
    .actions { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
    .actions:empty { display: none; }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
