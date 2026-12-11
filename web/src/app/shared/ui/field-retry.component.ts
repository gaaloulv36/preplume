import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { FieldService } from '../../core/field.service';

/**
 * "Try again" for a page whose field could not be resolved because /api/tracks failed. Reloads the
 * tracks; the page's field effect then loads its data. Renders nothing while the tracks are fine.
 */
@Component({
  selector: 'app-field-retry',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (field.failed()) {
      <button type="button" class="btn btn-secondary field-retry" (click)="retry()">Try again</button>
    }
  `,
  styles: `:host { display: block; margin-top: var(--space-2); } :host:empty { display: none; }`,
})
export class FieldRetryComponent {
  protected readonly field = inject(FieldService);
  /** Emits after the reload attempt finishes (whether or not it succeeded). */
  readonly retried = output<void>();

  protected retry(): void {
    this.field.load().subscribe({ complete: () => this.retried.emit() });
  }
}
