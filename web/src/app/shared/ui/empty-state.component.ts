import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

/** Friendly placeholder for empty lists: icon, title, message and an optional action slot. */
@Component({
  selector: 'app-empty-state',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // `title` is a component input; stop a static title="..." attribute from also showing as a native tooltip.
  host: { '[attr.title]': 'null' },
  template: `
    <div class="empty">
      <span class="bubble"><app-icon [name]="icon()" [size]="28" /></span>
      <p class="title">{{ title() }}</p>
      @if (message()) {
        <p class="message">{{ message() }}</p>
      }
      <div class="action"><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .empty {
      display: flex; flex-direction: column; align-items: center; text-align: center;
      padding: var(--space-8) var(--space-6); border: 1px dashed var(--border); border-radius: var(--radius-lg);
      background: color-mix(in srgb, var(--surface) 60%, transparent);
    }
    .bubble {
      display: grid; place-items: center; width: 56px; height: 56px; margin-bottom: var(--space-4);
      border-radius: 50%; color: var(--accent); background: var(--accent-soft);
    }
    .title { margin: 0; font-weight: 600; font-size: var(--text-lg); }
    .message { margin: var(--space-2) 0 0; color: var(--text-muted); max-width: 48ch; }
    .action { margin-top: var(--space-5); }
    .action:empty { display: none; }
  `,
})
export class EmptyStateComponent {
  readonly icon = input.required<string>();
  readonly title = input.required<string>();
  readonly message = input<string>();
}
