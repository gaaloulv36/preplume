import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Track } from '../../core/api.models';
import { fieldAccent, fieldAccentSoft } from '../../core/field-accent';
import { IconComponent } from '../../shared/ui/icon.component';

/** Dashboard hero pill naming the current field ("Software Engineering prep") in its accent. */
@Component({
  selector: 'app-field-tag',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'field-tag', '[style.color]': 'color()', '[style.background]': 'soft()' },
  template: `<app-icon [name]="track().icon" [size]="14" /> {{ track().name }} prep`,
  styles: `
    :host {
      display: inline-flex; align-items: center; gap: var(--space-1); margin: 0 0 var(--space-2);
      padding: 2px var(--space-2); border-radius: 999px; font-size: var(--text-xs); font-weight: 600;
    }
  `,
})
export class FieldTagComponent {
  readonly track = input.required<Track>();
  protected readonly color = computed(() => fieldAccent(this.track().accent));
  protected readonly soft = computed(() => fieldAccentSoft(this.track().accent));
}
