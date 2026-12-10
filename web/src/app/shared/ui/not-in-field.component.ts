import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FieldService } from '../../core/field.service';
import { EmptyStateComponent } from './empty-state.component';

/** Problem sections named in the sidebar; /problems?section= picks the right one. */
const PROBLEM_SECTION_NAMES: Record<string, string> = { 'dotnet-internals': '.NET Internals', algorithms: 'Algorithms' };

/** Shown instead of a code tool (problems, IL Explorer) the current field does not include. */
@Component({
  selector: 'app-not-in-field',
  imports: [RouterLink, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-empty-state icon="compass" [title]="title()" message="Switch field from the sidebar, or keep preparing with this field's questions.">
      <a class="btn" routerLink="/">Back to dashboard</a>
    </app-empty-state>
  `,
})
export class NotInFieldComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly field = inject(FieldService);
  private readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  protected readonly title = computed(() => {
    const section = this.query().get('section') ?? '';
    const feature = PROBLEM_SECTION_NAMES[section] ?? (this.data()['feature'] as string | undefined) ?? 'This page';
    return `${feature} isn't part of ${this.field.current()?.name ?? 'this field'}`;
  });
}
