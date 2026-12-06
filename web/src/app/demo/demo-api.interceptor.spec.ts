import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { demoInterceptors, demoProviders } from './demo.providers';
import { DEMO_MODE } from './demo-mode';
import { demoApiInterceptor, DEMO_CATALOG_LOADER, DemoCatalog } from './demo-api.interceptor';
import { localToday } from './logic/card-stats';

const card = (id: string, topicId: string, extra: object = {}) => ({
  id, topicId, kind: 'Concept', question: `Q ${id}`, answerMarkdown: `A ${id}`, tags: [], difficulty: 'Easy', ...extra,
});

const CATALOG: DemoCatalog = {
  sections: [
    { id: 'dotnet', name: '.NET', icon: 'code-2', description: 'd' },
    { id: 'soft', name: 'Soft', icon: 'heart', description: 'd2' },
  ],
  topics: [
    { id: 'csharp', name: 'C#', section: 'dotnet', synonyms: ['c#', 'linq'], profileWeight: 3 },
    { id: 'kafka', name: 'Kafka', section: 'dotnet', synonyms: [], profileWeight: 0 },
    { id: 'behavioral', name: 'Behavioral', section: 'soft', synonyms: [], profileWeight: 2 },
  ],
  cards: [
    card('c1', 'csharp'), card('c2', 'csharp'), card('k1', 'kafka'), card('b1', 'behavioral', { kind: 'Behavioral' }),
  ],
  lessons: [
    { id: 'l1', title: 'One', summary: 's1', minutes: 5, order: 1, relatedTopicIds: [], markdown: '# one' },
    { id: 'l2', title: 'Two', summary: 's2', minutes: 6, order: 2, relatedTopicIds: [], markdown: '# two' },
    { id: 'l3', title: 'Three', summary: 's3', minutes: 7, order: 3, relatedTopicIds: [], markdown: '# three' },
  ],
  problems: [
    {
      id: 'two-sum', title: 'Two Sum', section: 'algorithms', pattern: 'hash', difficulty: 'Easy', tags: ['array'],
      solved: false, descriptionMarkdown: '# Two Sum', starterCode: 'class S {}', methodName: 'Solve',
      visibleTests: [{ name: 't1', args: [1], expected: 2 }],
    },
  ],
} as unknown as DemoCatalog;

function setup(): ApiService {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([demoApiInterceptor])),
      { provide: DEMO_CATALOG_LOADER, useValue: () => Promise.resolve(CATALOG) },
    ],
  });
  return TestBed.inject(ApiService);
}

async function status(p: Promise<unknown>): Promise<number | undefined> {
  try {
    await p;
    return undefined;
  } catch (e) {
    return (e as HttpErrorResponse).status;
  }
}

describe('demoApiInterceptor', () => {
  let api: ApiService;
  beforeEach(() => {
    localStorage.clear();
    api = setup();
  });
  afterEach(() => localStorage.clear());

  it('serves /api/sections with stats from the catalog', async () => {
    const sections = await firstValueFrom(api.getSections());
    expect(sections.map((s) => s.id)).toEqual(['dotnet', 'soft']);
    const dotnet = sections[0];
    expect(dotnet.stats).toEqual({ cards: 3, reviewed: 0, mastered: 0, dueToday: 3, masteryPercent: 0 });
    expect(dotnet.topics.map((t) => t.id)).toEqual(['csharp', 'kafka']);
    expect(dotnet.topics[0].stats.cards).toBe(2);
    expect((await firstValueFrom(api.getSection('DOTNET'))).id).toBe('dotnet');
    expect(await status(firstValueFrom(api.getSection('nope')))).toBe(404);
  });

  it('persists a review: the card is no longer due after a reload', async () => {
    const state = await firstValueFrom(api.reviewCard('c1', 'Good'));
    expect(state).toMatchObject({ cardId: 'c1', repetitions: 1, intervalDays: 1, easeFactor: 2.5 });
    expect(state.dueDate > localToday(new Date())).toBe(true);

    api = setup(); // "reload": new injector, same localStorage
    const due = await firstValueFrom(api.getDueCards({ sectionId: 'dotnet' }));
    expect(due.map((c) => c.id)).toEqual(['c2', 'k1']);
    const all = await firstValueFrom(api.getCards({ topicId: 'csharp' }));
    expect(all.find((c) => c.id === 'c1')!.dueDate).toBe(state.dueDate);
    expect(all.find((c) => c.id === 'c2')!.dueDate).toBeNull();
    const sections = await firstValueFrom(api.getSections());
    expect(sections[0].stats).toMatchObject({ reviewed: 1, dueToday: 2 });
  });

  it('rejects bad grades with 400 and unknown cards with 404', async () => {
    expect(await status(firstValueFrom(api.reviewCard('c1', 'Bogus' as never)))).toBe(400);
    expect(await status(firstValueFrom(api.reviewCard('c1', '3' as never)))).toBe(400);
    expect(await status(firstValueFrom(api.reviewCard('nope', 'Good')))).toBe(404);
  });

  it('clamps the due limit and filters cards by kind', async () => {
    expect((await firstValueFrom(api.getDueCards({ limit: 2 }))).length).toBe(2);
    expect((await firstValueFrom(api.getDueCards({ limit: 0 }))).length).toBe(1);
    expect((await firstValueFrom(api.getCards({ kind: 'Behavioral' }))).map((c) => c.id)).toEqual(['b1']);
    expect(await status(firstValueFrom(api.getCards({ sectionId: 'nope' })))).toBe(404);
  });

  it('completes and un-completes a lesson, persisted, with prev/next', async () => {
    await firstValueFrom(api.completeLesson('l2'));
    api = setup();
    const list = await firstValueFrom(api.getLessons());
    expect(list.map((l) => l.completed)).toEqual([false, true, false]);
    expect('markdown' in list[0]).toBe(false);
    const detail = await firstValueFrom(api.getLesson('l2'));
    expect(detail).toMatchObject({ completed: true, prevId: 'l1', nextId: 'l3', markdown: '# two' });
    expect((await firstValueFrom(api.getLesson('l1'))).prevId).toBeNull();
    expect((await firstValueFrom(api.getProgress())).lessons).toEqual({ completed: 1, total: 3 });

    await firstValueFrom(api.uncompleteLesson('l2'));
    api = setup();
    expect((await firstValueFrom(api.getLesson('l2'))).completed).toBe(false);
    expect(await status(firstValueFrom(api.completeLesson('zzz')))).toBe(404);
  });

  it('creates a session, answers a question and reads it back', async () => {
    const created = await firstValueFrom(api.createSession({ topicIds: ['csharp'], questionCount: 5, minutes: 30 }));
    expect(created.questions.length).toBe(2);
    expect(created.questions.every((q) => q.topicId === 'csharp')).toBe(true);
    const cardId = created.questions[0].cardId;

    const ans = await firstValueFrom(api.answer(created.id, cardId, 'my answer', 3));
    expect(ans.answerMarkdown).toBe(`A ${cardId}`);
    expect(await status(firstValueFrom(api.answer(created.id, cardId, 'again', 3)))).toBe(409);
    expect(await status(firstValueFrom(api.answer(created.id, 'b1', 'x', 3)))).toBe(400);
    expect(await status(firstValueFrom(api.answer(created.id, cardId, 'x', 9)))).toBe(400);
    expect(await status(firstValueFrom(api.answer('missing', cardId, 'x', 1)))).toBe(404);

    api = setup();
    const detail = await firstValueFrom(api.getSession(created.id));
    expect(detail.answers).toHaveLength(1);
    expect(detail.answers[0]).toMatchObject({ cardId, answerText: 'my answer', selfScore: 3, late: false, topicId: 'csharp' });
    expect(detail.averageScore).toBe(3);
    expect(detail.topicIds).toEqual(['csharp']);
    const list = await firstValueFrom(api.getSessions());
    expect(list[0]).toMatchObject({ id: created.id, questionCount: 2, answeredCount: 1, averageScore: 3 });
    expect(await status(firstValueFrom(api.getSession('missing')))).toBe(404);

    const progress = await firstValueFrom(api.getProgress());
    expect(progress.topics.find((t) => t.topicId === 'csharp')!.avgSelfScore).toBe(3);
    expect(progress.streakDays).toBe(1);
  });

  it('validates session creation like the backend', async () => {
    expect(await status(firstValueFrom(api.createSession({ topicIds: ['csharp'], questionCount: 0 })))).toBe(400);
    expect(await status(firstValueFrom(api.createSession({ topicIds: ['csharp'], minutes: 2 })))).toBe(400);
    expect(await status(firstValueFrom(api.createSession({})))).toBe(400);
    expect(await status(firstValueFrom(api.createSession({ topicIds: ['unknown'] })))).toBe(400);
  });

  it('creates a session from a job description via the matcher', async () => {
    const created = await firstValueFrom(api.createSession({ jobDescription: 'We use Kafka daily', questionCount: 3 }));
    expect(created.questions.map((q) => q.topicId)).toEqual(['kafka', 'behavioral']);
  });

  it('matches a job description and reports strengths', async () => {
    const m = await firstValueFrom(api.match('Senior C# engineer, LINQ, Kafka'));
    expect(m.strengths.map((s) => s.topicId)).toEqual(['csharp']);
    expect(m.gaps.map((s) => s.topicId)).toEqual(['kafka']);
    expect(m.studyTopicIds).toContain('behavioral');
    expect(m.coveragePercent).toBe(50);
  });

  it('returns a valid progress response with zeros for an empty localStorage', async () => {
    const p = await firstValueFrom(api.getProgress());
    expect(p.streakDays).toBe(0);
    expect(p.lessons).toEqual({ completed: 0, total: 3 });
    expect(p.problems).toEqual([{ section: 'algorithms', solved: 0, total: 1 }]);
    expect(p.topics[0]).toEqual({
      topicId: 'csharp', name: 'C#', profileWeight: 3, cardsTotal: 2, cardsReviewed: 0, dueToday: 2, avgSelfScore: null,
    });
    expect(p.sections.map((s) => s.id)).toEqual(['dotnet', 'soft']);
    expect(p.sections[0].stats.cards).toBe(3);
  });

  it('resets corrupt store JSON instead of failing', async () => {
    localStorage.setItem('preplume-demo:reviews', 'oops');
    localStorage.setItem('preplume-demo:sessions', '{"x":1}');
    localStorage.setItem('preplume-demo:lessons', '[[');
    api = setup();
    expect((await firstValueFrom(api.getProgress())).topics.length).toBe(3);
    expect((await firstValueFrom(api.getSessions()))).toEqual([]);
    expect((await firstValueFrom(api.getLessons())).every((l) => !l.completed)).toBe(true);
    expect(localStorage.getItem('preplume-demo:reviews')).toBe('{}');
  });

  it('serves problems without leaking a pass, and the judge/IL/solution are unavailable', async () => {
    const list = await firstValueFrom(api.getProblems('algorithms'));
    expect(list).toEqual([
      { id: 'two-sum', title: 'Two Sum', section: 'algorithms', pattern: 'hash', difficulty: 'Easy', tags: ['array'], solved: false },
    ]);
    expect(await firstValueFrom(api.getProblems('other'))).toEqual([]);
    const detail = await firstValueFrom(api.getProblem('two-sum'));
    expect(detail).toMatchObject({ methodName: 'Solve', starterCode: 'class S {}', lastSubmissionCode: null, solved: false });

    const run = await firstValueFrom(api.submit('two-sum', 'class S {}'));
    expect(run.status).toBe('Crashed');
    expect(run.tests).toEqual([]);
    expect(run.stdout).toBe(
      "The code judge runs only in the full Preplume app (dotnet run). This public demo can't execute C#.",
    );

    const il = await firstValueFrom(api.disassemble('class A {}', false));
    expect(il.methods).toEqual([]);
    expect(il.diagnostics[0].message).toBe('IL Explorer needs the full Preplume app — not available in the demo.');

    expect(await status(firstValueFrom(api.getSolution('two-sum')))).toBe(404);
  });

  it('returns 404 for unknown problems', async () => {
    expect(await status(firstValueFrom(api.getProblem('nope')))).toBe(404);
    expect(await status(firstValueFrom(api.submit('nope', 'x')))).toBe(404);
    expect(await status(firstValueFrom(api.getSolution('nope')))).toBe(404);
  });

  it('rejects an invalid card kind with 400', async () => {
    expect(await status(firstValueFrom(api.getCards({ kind: 'Bogus' as never })))).toBe(400);
  });

  it('maps a catalog load failure to 503', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([demoApiInterceptor])),
        { provide: DEMO_CATALOG_LOADER, useValue: () => Promise.reject(new Error('boom')) },
      ],
    });
    expect(await status(firstValueFrom(TestBed.inject(ApiService).getProgress()))).toBe(503);
  });

  it('the real demo providers intercept /api calls and turn on DEMO_MODE', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors(demoInterceptors)),
        ...demoProviders,
        { provide: DEMO_CATALOG_LOADER, useValue: () => Promise.resolve(CATALOG) },
      ],
    });
    expect(TestBed.inject(DEMO_MODE)).toBe(true);
    expect((await firstValueFrom(TestBed.inject(ApiService).getSections())).length).toBe(2);
  });
});
