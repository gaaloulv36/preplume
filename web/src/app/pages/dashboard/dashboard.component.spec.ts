import { FieldService } from '../../core/field.service';
import { fieldStub, track } from '../../core/field.fixtures';
import { rewardsState } from '../../core/rewards.fixtures';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, Subject, of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import {
  LessonSummaryDto,
  ProblemSummary,
  ProgressDto,
  SectionProgressItemDto,
  SessionSummaryDto,
} from '../../core/api.models';
import { DashboardComponent } from './dashboard.component';

const section = (
  id: string,
  stats: Partial<SectionProgressItemDto['stats']> = {},
): SectionProgressItemDto => ({
  id,
  name: id.toUpperCase(),
  icon: 'server',
  stats: { cards: 10, reviewed: 0, mastered: 0, dueToday: 0, masteryPercent: 0, ...stats },
});

const progress = (over: Partial<ProgressDto> = {}): ProgressDto => ({
  topics: [],
  problems: [
    { section: 'algorithms', solved: 3, total: 12 },
    { section: 'dotnet-internals', solved: 1, total: 4 },
  ],
  streakDays: 6,
  sections: [
    section('dotnet', { cards: 20, mastered: 5, dueToday: 2, masteryPercent: 25 }),
    section('backend', { cards: 10, mastered: 1, dueToday: 3, masteryPercent: 10 }),
    section('soft', { cards: 8, mastered: 4, dueToday: 4, masteryPercent: 50 }),
  ],
  lessons: { completed: 2, total: 7 },
  ...over,
});

const problem = (id: string, section: string, solved: boolean): ProblemSummary => ({
  id,
  title: `Title ${id}`,
  section,
  pattern: 'p',
  difficulty: 'Easy',
  tags: [],
  solved,
});

const problems: ProblemSummary[] = [
  problem('il-1', 'dotnet-internals', false),
  problem('two-sum', 'algorithms', true),
  problem('three-sum', 'algorithms', false),
];

const lesson = (id: string, order: number, completed: boolean): LessonSummaryDto => ({
  id,
  title: `Lesson ${id}`,
  summary: '',
  minutes: 5,
  order,
  relatedTopicIds: [],
  completed,
});

const lessons: LessonSummaryDto[] = [lesson('star', 2, false), lesson('intro', 1, true), lesson('conflict', 3, false)];

const sessions: SessionSummaryDto[] = Array.from({ length: 8 }, (_, i) => ({
  id: `s${i}`,
  startedUtc: new Date(Date.UTC(2026, 11, 1 + i, 10)).toISOString(),
  endsUtc: new Date(Date.UTC(2026, 11, 1 + i, 11)).toISOString(),
  questionCount: 10,
  answeredCount: i,
  averageScore: i === 0 ? null : 2.5,
}));

function setup(over: Partial<Record<'getProgress' | 'getSessions' | 'getProblems' | 'getLessons' | 'getRewards', () => unknown>> = {}) {
  TestBed.configureTestingModule({
    imports: [DashboardComponent],
    providers: [
      provideRouter([]),
      {
        provide: ApiService,
        useValue: {
          getProgress: () => of(progress()),
          getSessions: () => of(sessions),
          getProblems: () => of(problems),
          getLessons: () => of(lessons),
          getRewards: () => of(rewardsState()),
          ...over,
        },
      },
      { provide: FieldService, useValue: fieldStub() },
    ],
  });
  const fixture = TestBed.createComponent(DashboardComponent);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('DashboardComponent', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    [5, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [17, 'Good afternoon'],
    [18, 'Good evening'],
    [2, 'Good evening'],
  ])('greets by the local hour (%i h -> %s)', (hour, greeting) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 4, hour, 30));
    const el = setup();
    expect(text(el.querySelector('app-page-header h1'))).toBe(greeting);
  });

  it('shows the streak as a badge in the header', () => {
    const el = setup();
    expect(text(el.querySelector('.streak'))).toContain('6-day streak');
  });

  it('mentions behavioral in the Due today hint only when the soft section has cards', () => {
    const withSoft = setup();
    expect(text(withSoft.querySelector('app-stat-tile'))).toContain('behavioral included');
    TestBed.resetTestingModule();
    const noSoft = setup({
      getProgress: () => of(progress({ sections: [section('dotnet', { dueToday: 2 }), section('soft', { cards: 0, dueToday: 0 })] })),
    });
    const hint = text(noSoft.querySelector('app-stat-tile'));
    expect(hint).toContain('cards waiting for review');
    expect(hint).not.toContain('behavioral');
    TestBed.resetTestingModule();
    const noSection = setup({ getProgress: () => of(progress({ sections: [section('dotnet', { dueToday: 2 })] })) });
    expect(text(noSection.querySelector('app-stat-tile'))).not.toContain('behavioral');
  });

  it('shows the four KPI tiles with the right values', () => {
    const el = setup();
    const tileEls = Array.from(el.querySelectorAll('app-stat-tile'));
    const tiles = tileEls.map(text);
    const values = tileEls.map(t => text(t.querySelector('.value')));
    expect(tiles.length).toBe(4);
    expect(values).toEqual(['9', '6 / 30', '4 / 16', '2 / 7']);
    // Due today: all sections, soft included (2 + 3 + 4).
    expect(tiles[0]).toContain('Due today');
    expect(tiles[0]).toContain('9');
    // Cards mastered: technical sections only (5 + 1 of 20 + 10).
    expect(tiles[1]).toContain('Cards mastered');
    expect(tiles[1]).toContain('6 / 30');
    // Problems solved across both sections.
    expect(tiles[2]).toContain('Problems solved');
    expect(tiles[2]).toContain('4 / 16');
    expect(tiles[3]).toContain('Lessons completed');
    expect(tiles[3]).toContain('2 / 7');
  });

  it('lists up-next actions: due review, first unsolved problem (algorithms first), first incomplete lesson', () => {
    const el = setup();
    const rows = Array.from(el.querySelectorAll<HTMLAnchorElement>('.up-next a.next-row'));
    expect(rows.map(r => r.getAttribute('href'))).toEqual(['/questions/study?mode=due', '/problems/three-sum', '/soft-skills/star']);
    expect(text(rows[0])).toContain('Review 9 due cards');
    expect(text(rows[1])).toContain('Next problem: Title three-sum');
    expect(text(rows[2])).toContain('Continue lesson: Lesson star');
  });

  it('says "Start lesson" until a lesson has been completed', () => {
    const el = setup({ getLessons: () => of(lessons.map(l => ({ ...l, completed: false }))) });
    const rows = Array.from(el.querySelectorAll('.up-next a.next-row'));
    expect(text(rows[rows.length - 1])).toContain('Start lesson: Lesson intro');
  });

  it('Due today hint mentions behavioral cards, and the problems link carries the section', () => {
    const el = setup();
    expect(text(el.querySelectorAll('app-stat-tile')[0])).toContain('behavioral');
    const links = Array.from(el.querySelectorAll<HTMLAnchorElement>('.problems-panel a')).map(a => a.getAttribute('href'));
    expect(links).toContain('/problems?section=algorithms');
  });

  it('hides up-next rows when there is nothing to do', () => {
    const el = setup({
      getProgress: () =>
        of(progress({ sections: [section('dotnet', { dueToday: 0 }), section('soft', { dueToday: 0 })] })),
      getProblems: () => of(problems.map(p => ({ ...p, solved: true }))),
      getLessons: () => of(lessons.map(l => ({ ...l, completed: true }))),
    });
    expect(el.querySelectorAll('.up-next a.next-row').length).toBe(0);
    expect(text(el.querySelector('.up-next'))).toContain('all caught up');
  });

  it('hides only the rows whose source has nothing (or failed)', () => {
    const el = setup({ getProblems: () => throwError(() => new Error('down')) });
    const hrefs = Array.from(el.querySelectorAll('.up-next a.next-row')).map(r => r.getAttribute('href'));
    expect(hrefs).toEqual(['/questions/study?mode=due', '/soft-skills/star']);
  });

  it('does not claim "all caught up" when every source failed', () => {
    const down = () => throwError(() => new Error('down'));
    const el = setup({ getProgress: down, getSessions: down, getProblems: down, getLessons: down });
    expect(text(el.querySelector('.up-next'))).not.toContain('all caught up');
    expect(text(el.querySelector('.up-next'))).toContain("Couldn't load suggestions");
  });

  it('does not claim "all caught up" when only progress failed and the other sources are empty', () => {
    const el = setup({
      getProgress: () => throwError(() => new Error('down')),
      getProblems: () => of([]),
      getLessons: () => of([]),
    });
    expect(el.querySelectorAll('.up-next app-next-row').length).toBe(0);
    expect(text(el.querySelector('.up-next'))).not.toContain('all caught up');
    expect(text(el.querySelector('.up-next'))).toContain("Couldn't load suggestions");
  });

  it('gives up-next rows a title tooltip with the full text', () => {
    const el = setup();
    const rows = Array.from(el.querySelectorAll('.up-next a.next-row'));
    expect(rows[1].getAttribute('title')).toBe('Next problem: Title three-sum');
  });

  it('shows a readiness card per technical section (no soft) linking to /questions/:id', () => {
    const el = setup();
    const cards = Array.from(el.querySelectorAll<HTMLAnchorElement>('.readiness a.section-card'));
    expect(cards.map(c => c.getAttribute('href'))).toEqual(['/questions/dotnet', '/questions/backend']);
    expect(cards[0].querySelector('app-progress-ring')).toBeTruthy();
    expect(text(cards[0])).toContain('DOTNET');
    expect(text(cards[0])).toContain('25%');
    expect(text(cards[0])).toContain('due 2');
    expect(text(cards[0])).toContain('20 cards');
  });

  it('lists the 5 newest mock interviews with a See all link', () => {
    const el = setup();
    const rows = Array.from(el.querySelectorAll('.recent a.session-row'));
    expect(rows.length).toBe(5);
    expect(rows[0].getAttribute('href')).toBe('/interview/s7');
    expect(rows[4].getAttribute('href')).toBe('/interview/s3');
    expect(el.querySelector('.recent a[href="/interviews"]')).toBeTruthy();
  });

  it('shows a progress bar per problem section', () => {
    const el = setup();
    const rows = Array.from(el.querySelectorAll('.problems-panel .problem-section'));
    expect(rows.length).toBe(2);
    expect(text(rows[0])).toContain('Algorithms');
    expect(text(rows[0])).toContain('3 / 12');
    expect(rows[0].querySelector('app-progress-bar')).toBeTruthy();
    expect(text(rows[1])).toContain('.NET Internals');
  });

  it('shows skeletons while loading', () => {
    const el = setup({
      getProgress: () => NEVER,
      getSessions: () => NEVER,
      getProblems: () => NEVER,
      getLessons: () => NEVER,
    });
    expect(el.querySelectorAll('app-skeleton').length).toBeGreaterThanOrEqual(4);
    expect(el.querySelector('app-stat-tile')).toBeNull();
    expect(el.querySelector('.error')).toBeNull();
  });

  it('shows the API-down error when progress fails, but other blocks still render', () => {
    const el = setup({ getProgress: () => throwError(() => new Error('down')) });
    expect(text(el.querySelector('.error'))).toContain('Could not reach the API');
    expect(el.querySelector('app-stat-tile')).toBeNull();
    expect(el.querySelector('.readiness a.section-card')).toBeNull();
    expect(el.querySelectorAll('.recent a.session-row').length).toBe(5);
  });

  it('does not show the API-down error when only sessions fail', () => {
    const el = setup({ getSessions: () => throwError(() => new Error('down')) });
    expect(el.querySelector('.error')).toBeNull();
    expect(el.querySelectorAll('app-stat-tile').length).toBe(4);
    expect(el.querySelector('.recent a.session-row')).toBeNull();
  });

  it('shows the rank hero at the top', () => {
    const el = setup();
    const hero = el.querySelector('.hero app-rank-hero');
    expect(hero).not.toBeNull();
    expect(text(hero!.querySelector('.rank-name'))).toBe('Hero');
  });

  it('a failing rewards API shows the hero fallback without breaking the dashboard', () => {
    const el = setup({ getRewards: () => throwError(() => new Error('down')) });
    expect(el.querySelector('app-rank-hero .fallback')).not.toBeNull();
    expect(el.querySelectorAll('app-stat-tile').length).toBe(4);
    expect(el.querySelector('.error')).toBeNull();
    expect(text(el.querySelector('.streak'))).toContain('6-day streak');
  });
});

describe('DashboardComponent (fields)', () => {
  function setupField(features: string[] = ['codeJudge', 'ilExplorer'], field = fieldStub('software', features)) {
    if (field.current()) field.current.set(track('software', { name: 'Software Engineering', features }));
    const getProgress = vi.fn((_track?: string) => of(progress()));
    const getRewards = vi.fn(() => of(rewardsState()));
    const getProblems = vi.fn(() => of(problems));
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: { getProgress, getRewards, getSessions: () => of(sessions), getProblems, getLessons: () => of(lessons) },
        },
        { provide: FieldService, useValue: field },
      ],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, field, getProgress, getRewards, getProblems };
  }
  async function settle(fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('before the tracks load shows a neutral layout: no code-judge UI, three tiles, one column, no problems request', async () => {
    const { fixture, field, el, getProblems } = setupField([], fieldStub(null));
    await settle(fixture);
    expect(el.querySelector('.problems-panel')).toBeNull();
    expect(text(el.querySelector('.tiles'))).not.toContain('Problems solved');
    expect(el.querySelectorAll('.tiles > .card').length).toBe(3);
    expect(el.querySelector('.tiles')!.classList).toContain('three');
    expect(el.querySelector('.columns')!.classList).toContain('single');
    expect(getProblems).not.toHaveBeenCalled();

    // Software only gains elements once the tracks confirm the code judge.
    field.switchTo('software', { name: 'Software Engineering', features: ['codeJudge', 'ilExplorer'] });
    await settle(fixture);
    expect(el.querySelector('.problems-panel')).toBeTruthy();
    expect(el.querySelectorAll('.tiles app-stat-tile').length).toBe(4);
    expect(text(el.querySelector('.up-next'))).toContain('Next problem');
    expect(getProblems).toHaveBeenCalledTimes(1);
  });

  it('never asks for problems in a field without the code judge', async () => {
    const { fixture, field, el, getProblems } = setupField([], fieldStub(null));
    field.switchTo('mechanical', { name: 'Mechanical Engineering', features: [] });
    await settle(fixture);
    expect(getProblems).not.toHaveBeenCalled();
    expect(el.querySelector('.problems-panel')).toBeNull();
    expect(text(el.querySelector('.up-next'))).toContain('Review');
    expect(text(el.querySelector('.up-next'))).not.toContain("Couldn't load suggestions");
  });

  it('drops a late reply for a previous field', async () => {
    const replies: Record<string, Subject<ProgressDto>> = { a: new Subject(), b: new Subject() };
    const { fixture, field, el, getProgress } = setupField([], fieldStub(null));
    getProgress.mockImplementation((track?: string) => replies[track!]);
    field.switchTo('a', { features: [] });
    await settle(fixture);
    field.switchTo('b', { features: [] });
    await settle(fixture);
    replies['b'].next(progress({ sections: [section('bsec', { cards: 7, mastered: 3 })] }));
    replies['a'].next(progress({ sections: [section('asec', { cards: 99, mastered: 50 })] }));
    await settle(fixture);
    expect(getProgress.mock.calls.map(c => c[0])).toEqual(['a', 'b']);
    expect(text(el.querySelector('.tiles'))).toContain('3 / 7');
    expect(text(el.querySelector('.tiles'))).not.toContain('50 / 99');
  });

  it('offers a retry when the tracks fail, and loads once they arrive', async () => {
    const { fixture, field, el, getProgress } = setupField([], fieldStub(null));
    field.failed.set(true);
    await settle(fixture);
    el.querySelector<HTMLButtonElement>('button.field-retry')!.click();
    expect(field.loadCalls()).toBe(1);
    field.failed.set(false);
    field.switchTo('mechanical', { features: [] });
    await settle(fixture);
    expect(getProgress.mock.calls).toEqual([['mechanical']]);
    expect(el.querySelector('p.error')).toBeNull();
    expect(el.querySelector('button.field-retry')).toBeNull();
  });

  it('names the field in the hero', () => {
    const { el } = setupField();
    expect(text(el.querySelector('.field-tag'))).toBe('Software Engineering prep');
  });

  it('scopes the stats to the field while XP and rank stay global', async () => {
    const { fixture, field, getProgress, getRewards } = setupField();
    expect(getProgress).toHaveBeenLastCalledWith('software');
    expect(getRewards).toHaveBeenCalledWith();
    field.switchTo('data', { name: 'Data Science' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getProgress).toHaveBeenLastCalledWith('data');
    expect(getProgress).toHaveBeenCalledTimes(2);
    expect(getRewards.mock.calls.every(c => c.length === 0)).toBe(true);
    expect(text(fixture.nativeElement.querySelector('.field-tag'))).toBe('Data Science prep');
  });

  it('asks for no field stats until the tracks load, then once for the validated field', async () => {
    const { fixture, field, el, getProgress } = setupField([], fieldStub(null));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getProgress).not.toHaveBeenCalled();
    expect(el.querySelector('.tiles app-skeleton')).toBeTruthy();
    field.switchTo('mechanical', { name: 'Mechanical Engineering' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getProgress.mock.calls).toEqual([['mechanical']]);
    expect(text(el.querySelector('.field-tag'))).toBe('Mechanical Engineering prep');
  });

  it('shows the API-down error when the tracks cannot be loaded', async () => {
    const { fixture, field, el, getProgress } = setupField([], fieldStub(null));
    field.failed.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getProgress).not.toHaveBeenCalled();
    expect(el.querySelector('p.error[role=alert]')).toBeTruthy();
  });

  it('shows the problems tile, panel and next problem in a field with the code judge', () => {
    const { el } = setupField();
    expect(text(el.querySelector('.tiles'))).toContain('Problems solved');
    expect(el.querySelectorAll('.tiles app-stat-tile').length).toBe(4);
    expect(el.querySelector('.problems-panel')).toBeTruthy();
    expect(text(el.querySelector('.up-next'))).toContain('Next problem');
    expect(el.querySelector('.tiles')!.classList).not.toContain('three');
    expect(el.querySelector('.columns')!.classList).not.toContain('single');
  });

  it('hides the problems tile, panel and next problem in a field without the code judge, with no grid gaps', () => {
    const { el } = setupField([]);
    expect(text(el.querySelector('.tiles'))).not.toContain('Problems solved');
    expect(el.querySelectorAll('.tiles app-stat-tile').length).toBe(3);
    expect(el.querySelector('.tiles')!.classList).toContain('three');
    expect(el.querySelector('.problems-panel')).toBeNull();
    expect(el.querySelector('.columns')!.classList).toContain('single');
    expect(text(el.querySelector('.up-next'))).not.toContain('Next problem');
    expect(text(el.querySelector('.up-next'))).toContain('Review');
  });

  it('shows three loading tiles in a field without the code judge', () => {
    const field = fieldStub('mechanical', []);
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: { getProgress: () => NEVER, getRewards: () => of(rewardsState()), getSessions: () => NEVER, getProblems: () => NEVER, getLessons: () => NEVER },
        },
        { provide: FieldService, useValue: field },
      ],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.tiles > .card').length).toBe(3);
    expect(el.querySelector('.tiles')!.classList).toContain('three');
  });

  it('copes with a progress payload that has no problem data', () => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: ApiService,
          useValue: {
            getProgress: () => of({ ...progress(), problems: undefined }), getRewards: () => of(rewardsState()),
            getSessions: () => of(sessions), getProblems: () => of([]), getLessons: () => of(lessons),
          },
        },
        { provide: FieldService, useValue: fieldStub('mechanical', []) },
      ],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('p.error')).toBeNull();
    expect(el.querySelectorAll('.tiles app-stat-tile').length).toBe(3);
  });
});
