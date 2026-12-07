import { RewardsService } from '../../core/rewards.service';
import { reward } from '../../core/rewards.fixtures';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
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
  const params = new BehaviorSubject(convertToParamMap({ lessonId }));
  TestBed.configureTestingModule({
    imports: [LessonComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: api },
      { provide: ActivatedRoute, useValue: { paramMap: params } },
    ],
  });
  const f = TestBed.createComponent(LessonComponent);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const go = (id: string) => {
    params.next(convertToParamMap({ lessonId: id }));
    f.detectChanges();
  };
  return { f, el, go };
}
const btn = (el: HTMLElement, text: string) =>
  Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent!.includes(text))!;

describe('LessonComponent', () => {
  let scrollTo: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  });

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

  it('scrolls to top on lesson-to-lesson navigation but not on first load', () => {
    const { go } = setup({ getLesson: (id: string) => of(detail({ id })) });
    expect(scrollTo).not.toHaveBeenCalled();
    go('negotiation');
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('a pending toggle does not leak onto the next lesson', () => {
    const inflight = new Subject<void>();
    const { f, el, go } = setup({
      getLesson: (id: string) => of(detail({ id })),
      completeLesson: () => inflight,
    });
    btn(el, 'Mark as complete').click();
    f.detectChanges();
    go('negotiation');
    expect(btn(el, 'Mark as complete').disabled).toBe(false);
    expect(el.querySelector('[role=alert]')).toBeNull();
    inflight.error(new Error('late'));
    f.detectChanges();
    expect(el.querySelector('[role=alert]')).toBeNull();
    expect(btn(el, 'Mark as complete').disabled).toBe(false);
  });

  it('shows an error message (not the empty state) for non-404 failures', () => {
    const { el } = setup({ getLesson: () => throwError(() => ({ status: 500 })) });
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Could not load this lesson');
    expect(el.querySelector('app-empty-state')).toBeNull();
  });

  it('prose styling is global: stylesheet defines .prose table/blockquote rules', () => {
    // [innerHTML] content has no scoping attributes, so rules must not live in component styles.
    const { f } = setup({ getLesson: () => of(detail()) });
    const componentCss = Array.from(document.querySelectorAll('style')).map(s => s.textContent).join('');
    expect(componentCss).not.toMatch(/\.prose\[_ngcontent[^}]*(table|blockquote)/);
    expect(f.nativeElement.querySelector('.prose')).not.toBeNull();
  });

  it('passes the lesson-complete reward to the rewards service (and tolerates an empty body)', () => {
    const r = reward({ xpGained: 25 });
    const { f, el } = setup({
      getLesson: () => of(detail()),
      completeLesson: vi.fn().mockReturnValueOnce(of({ reward: r })).mockReturnValueOnce(of(null)),
      uncompleteLesson: () => of(undefined),
    });
    const handle = vi.spyOn(TestBed.inject(RewardsService), 'handle').mockImplementation(() => {});
    btn(el, 'Mark as complete').click();
    f.detectChanges();
    expect(handle).toHaveBeenCalledWith(r);
    btn(el, 'undo').click();
    f.detectChanges();
    btn(el, 'Mark as complete').click();
    f.detectChanges();
    expect(handle).toHaveBeenLastCalledWith(undefined);
    expect(el.querySelector('app-badge')!.textContent).toContain('Completed');
  });
});
