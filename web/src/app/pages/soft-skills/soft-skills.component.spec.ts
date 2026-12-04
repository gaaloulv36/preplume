import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LessonSummaryDto, SectionDto } from '../../core/api.models';
import { SoftSkillsComponent } from './soft-skills.component';

const lesson = (order: number, completed: boolean): LessonSummaryDto => ({
  id: `l${order}`,
  title: `Lesson ${order}`,
  summary: `Summary ${order}`,
  minutes: 5 + order,
  order,
  relatedTopicIds: ['t1'],
  completed,
});
const soft = { id: 'soft', stats: { cards: 10, reviewed: 5, mastered: 3, dueToday: 4, masteryPercent: 30 } } as SectionDto;

function setup(lessons: LessonSummaryDto[], section: unknown = of(soft)) {
  TestBed.configureTestingModule({
    imports: [SoftSkillsComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: { getLessons: () => of(lessons), getSection: () => section } },
    ],
  });
  const f = TestBed.createComponent(SoftSkillsComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}
const cards = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('.lesson-card'));

describe('SoftSkillsComponent', () => {
  it('lists lessons in order with completed checks', () => {
    const el = setup([lesson(2, false), lesson(1, true), lesson(3, false)]);
    const c = cards(el);
    expect(c.map(x => x.querySelector('h3')!.textContent!.trim())).toEqual(['Lesson 1', 'Lesson 2', 'Lesson 3']);
    expect(c[0].textContent).toContain('6 min');
    expect(c[0].querySelector('.done')).not.toBeNull();
    expect(c[1].querySelector('.done')).toBeNull();
    expect(c[0].getAttribute('href')).toBe('/soft-skills/l1');
    expect(el.querySelector('app-progress-ring')!.textContent).toContain('33%');
  });

  it('Continue points to the first incomplete lesson', () => {
    const el = setup([lesson(1, true), lesson(2, false), lesson(3, false)]);
    expect(el.querySelector('a.continue')!.getAttribute('href')).toBe('/soft-skills/l2');
  });

  it('links to behavioural practice and shows practice stats', () => {
    const el = setup([lesson(1, false)]);
    const a = Array.from(el.querySelectorAll('a')).find(x => x.textContent!.includes('Practice behavioral questions'))!;
    expect(a.getAttribute('href')).toBe('/questions/study?section=soft&mode=due');
    expect(el.textContent).toContain('4 due today');
    expect(el.textContent).toContain('3 mastered');
  });

  it('degrades gracefully when the section call fails', () => {
    const el = setup([lesson(1, false)], throwError(() => new Error('x')));
    expect(el.textContent).not.toContain('due today');
    expect(cards(el).length).toBe(1);
  });

  it('shows the empty state when there are no lessons', () => {
    const el = setup([]);
    expect(el.querySelector('app-empty-state')).not.toBeNull();
    expect(el.querySelector('a.continue')).toBeNull();
  });

  it('shows an error when lessons fail to load', () => {
    TestBed.configureTestingModule({
      imports: [SoftSkillsComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { getLessons: () => throwError(() => new Error('x')), getSection: () => of(soft) } },
      ],
    });
    const f = TestBed.createComponent(SoftSkillsComponent);
    f.detectChanges();
    expect(f.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  });
});
