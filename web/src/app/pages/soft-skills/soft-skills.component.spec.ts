import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { SoftSkillsComponent } from './soft-skills.component';

function setup(params: Record<string, string>) {
  TestBed.configureTestingModule({
    imports: [SoftSkillsComponent],
    providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap(params)) } },
    ],
  });
  const f = TestBed.createComponent(SoftSkillsComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('SoftSkillsComponent (placeholder)', () => {
  it('renders a page header and an empty state', () => {
    const el = setup({});
    expect(el.querySelector('app-page-header h1')!.textContent?.trim()).toBe('Soft skills');
    expect(el.querySelector('app-empty-state')).toBeTruthy();
  });

  it('mentions the lesson when routed with a lessonId', () => {
    const el = setup({ lessonId: 'star-method' });
    expect(el.querySelector('app-page-header')!.textContent).toContain('star-method');
  });
});
