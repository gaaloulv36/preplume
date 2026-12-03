import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

/** Placeholder for the soft-skills lessons (Task 8). */
@Component({
  selector: 'app-soft-skills',
  imports: [PageHeaderComponent, EmptyStateComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Soft skills" [subtitle]="subtitle()" />
    <app-empty-state icon="heart-handshake" title="Lessons are on their way"
      message="Short, practical lessons on communication, storytelling and behavioural answers will live here.">
      <a class="btn btn-secondary" routerLink="/questions">Review questions instead</a>
    </app-empty-state>
  `,
})
export class SoftSkillsComponent {
  private readonly lessonId = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => p.get('lessonId'))));

  protected readonly subtitle = computed(() => {
    const id = this.lessonId();
    return id ? `Lesson “${id}”` : 'Communicate clearly, tell great stories and handle behavioural questions.';
  });
}
