import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { QuestionsComponent } from './questions.component';

function setup(params: Record<string, string>) {
  TestBed.configureTestingModule({
    imports: [QuestionsComponent],
    providers: [
      provideRouter([]),
      {
        provide: ApiService,
        useValue: {
          getProgress: () => of({ topics: [], problems: [], streakDays: 0, sections: [], lessons: { completed: 0, total: 0 } }),
          getDueCards: () => of([]),
          getCards: () => of([]),
        },
      },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap(params)) } },
    ],
  });
  const f = TestBed.createComponent(QuestionsComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('QuestionsComponent (placeholder)', () => {
  it('renders a page header and keeps the study session available', () => {
    const el = setup({});
    expect(el.querySelector('app-page-header h1')!.textContent?.trim()).toBe('Questions');
    expect(el.querySelector('app-cards')).toBeTruthy();
  });

  it('mentions the section when routed with a sectionId', () => {
    const el = setup({ sectionId: 'dotnet' });
    expect(el.querySelector('app-page-header')!.textContent).toContain('dotnet');
  });
});
