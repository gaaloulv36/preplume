import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

let nextId = 0;

/** Highlighted "Say this" box: the short, spoken version of a card's answer. Plain text, never HTML. */
@Component({
  selector: 'app-say-this',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="say" role="note" [attr.aria-labelledby]="labelId">
      <p class="label" [id]="labelId"><app-icon name="mic" [size]="14" /> Say this</p>
      <p class="text">{{ text() }}</p>
    </div>
  `,
  styles: `
    :host { display: block; }
    .say {
      padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
      background: var(--accent-soft); border-left: 3px solid var(--accent);
    }
    .label {
      display: flex; align-items: center; gap: var(--space-2); margin: 0 0 var(--space-1);
      color: var(--accent); font-size: var(--text-xs); font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
    }
    .text { margin: 0; color: var(--text); line-height: 1.55; overflow-wrap: anywhere; }
  `,
})
export class SayThisComponent {
  readonly text = input.required<string>();
  protected readonly labelId = `say-this-label-${++nextId}`;
}
