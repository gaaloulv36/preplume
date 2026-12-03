import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { CardsComponent } from '../cards/cards.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

/**
 * Placeholder for the grouped question bank (Task 7). Until then it embeds the existing
 * study session so reviewing due cards keeps working from the new sidebar entry.
 */
@Component({
  selector: 'app-questions',
  imports: [PageHeaderComponent, CardsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header [title]="'Questions'" [subtitle]="subtitle()" />
    <app-cards [showTitle]="false" />
  `,
})
export class QuestionsComponent {
  private readonly sectionId = toSignal(inject(ActivatedRoute).paramMap.pipe(map(p => p.get('sectionId'))));

  protected readonly subtitle = computed(() => {
    const id = this.sectionId();
    return id
      ? `Section “${id}” — the section view is coming soon; meanwhile review your due cards below.`
      : 'Spaced-repetition review of your question bank. Press Space to reveal, 1–4 to grade.';
  });
}
