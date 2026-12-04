import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LessonDetailDto } from '../../core/api.models';
import { LessonComponent } from './lesson.component';

const detail = (over: Partial<LessonDetailDto> = {}): LessonDetailDto => ({
  id: 'star',
  title: 'STAR stories',
  summary: 's',
  minutes: 8,
  order: 1,
  relatedTopicIds: ['beh-1', 'beh-2'],
  completed: false,
  markdown: '## Heading\n\nSome **bold** text.',
  prevId: null,
  nextId: 'negotiation',
  ...over,
});

function setup(api: Record<string, unknown>, lessonId = 'star') {
  TestBed.configureTestingModule({
    imports: [LessonComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: api },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ lessonId })) } },
    ],
  });
  const f = TestBed.createComponent(LessonComponent);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  return { f, el };
}
const btn = (el: HTMLElement, text: string) =>
  Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent!.includes(text))!;

describe('LessonComponent', () => {
  it('renders title, minutes and markdown', () => {
    const { el } = setup({ getLesson: () => of(detail()) });
    expect(el.querySelector('h1')!.textContent).toContain('STAR stories');
    expect(el.textContent).toContain('8 min');
    expect(el.querySelector('.prose h2')!.textContent).toBe('Heading');
    expect(el.querySelector('.prose strong')!.textContent).toBe('bold');
  });

  it('marks complete, flips the badge, and undo reverts', () => {
    const completeLesson = vi.fn(() => of(undefined));
    const uncompleteLesson = vi.fn(() => of(undefined));
    const { f, el } = setup({ getLesson: () => of(detail()), completeLesson, uncompleteLesson });
    expect(el.querySelector('app-badge')).toBeNull();
    btn(el, 'Mark as complete').click();
    f.detectChanges();
    expect(completeLesson).toHaveBeenCalledWith('star');
    expect(el.querySelector('app-badge')!.textContent).toContain('Completed');
    btn(el, 'undo').click();
    f.detectChanges();
    expect(uncompleteLesson).toHaveBeenCalledWith('star');
    expect(el.querySelector('app-badge')).toBeNull();
    expect(btn(el, 'Mark as complete')).toBeTruthy();
  });

  it('disables the button in flight and reverts with an error on failure', () => {
    const inflight = new Subject<void>();
    const { f, el } = setup({ getLesson: () => of(detail()), completeLesson: () => inflight });
    btn(el, 'Mark as complete').click();
    f.detectChanges();
    expect(btn(el, 'Completed').disabled).toBe(true);
    inflight.error(new Error('boom'));
    f.detectChanges();
    expect(btn(el, 'Mark as complete').disabled).toBe(false);
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(el.querySelector('app-badge')).toBeNull();
  });

  it('shows Prev / Next links and the practice link', () => {
    const { el } = setup({ getLesson: () => of(detail({ prevId: 'intro' })) });
    const hrefs = Array.from(el.querySelectorAll('a')).map(a => a.getAttribute('href'));
    expect(hrefs).toContain('/soft-skills/intro');
    expect(hrefs).toContain('/soft-skills/negotiation');
    expect(hrefs).toContain('/questions/study?topic=beh-1&mode=all');
  });

  it('omits Prev when there is none', () => {
    const { el } = setup({ getLesson: () => of(detail()) });
    expect(Array.from(el.querySelectorAll('a')).some(a => a.textContent!.includes('Previous'))).toBe(false);
  });

  it('shows the empty state for an unknown lesson', () => {
    const { el } = setup({ getLesson: () => throwError(() => ({ status: 404 })) }, 'nope');
    expect(el.querySelector('app-empty-state')).not.toBeNull();
    expect(el.textContent).toContain('Lesson not found');
  });
});
