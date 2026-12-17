import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../core/api.service';
import { demoInterceptors, demoProviders } from './demo.providers';
import { DEMO_MODE } from './demo-mode';
import { demoApiInterceptor, DEMO_CATALOG_LOADER, DemoCatalog } from './demo-api.interceptor';
import { localToday } from './logic/card-stats';

const card = (id: string, topicId: string, extra: object = {}) => ({
  id, topicId, kind: 'Concept', question: `Q ${id}`, shortAnswer: `S ${id}`, answerMarkdown: `A ${id}`, tags: [], level: 'junior', ...extra,
});

const rank = (id: string, minXp: number) => ({ id, name: id.toUpperCase(), title: `t-${id}`, icon: 'user', lore: `lore ${id}`, minXp });

const CATALOG: DemoCatalog = {
  ranks: [rank('mortal', 0), rank('hero', 5), rank('zeus', 400)],
  tracks: [
    { id: 'software', name: 'Software Engineering', icon: 'code-2', accent: 'violet', description: 'sw', features: ['codeJudge', 'ilExplorer'], status: 'ready' },
    { id: 'mechanical', name: 'Mechanical Engineering', icon: 'cog', accent: 'orange', description: 'me', features: [], status: 'coming-soon' },
  ],
  sections: [
    { id: 'dotnet', name: '.NET', icon: 'code-2', description: 'd', track: 'software' },
    { id: 'soft', name: 'Soft', icon: 'heart', description: 'd2', track: 'core' },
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

function setup(catalog: DemoCatalog = CATALOG): ApiService {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([demoApiInterceptor])),
      { provide: DEMO_CATALOG_LOADER, useValue: () => Promise.resolve(catalog) },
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
    expect(dotnet.stats).toEqual({
      cards: 3, reviewed: 0, mastered: 0, dueToday: 3, masteryPercent: 0,
      levels: { junior: 3, mid: 0, senior: 0, olympian: 0 },
    });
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
    expect(all.find((c) => c.id === 'c2')!.shortAnswer).toBe('S c2');
    expect(due[0].shortAnswer).toBe('S c2');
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
    expect(ans.shortAnswer).toBe(`S ${cardId}`);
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

  describe('rewards', () => {
    const yesterdayIso = new Date(Date.now() - 36 * 3600_000).toISOString();

    it('serves the whole ladder at /api/ranks', async () => {
      const ranks = await firstValueFrom(api.getRanks());
      expect(ranks.map((r) => r.id)).toEqual(['mortal', 'hero', 'zeus']);
      expect(ranks[1]).toEqual({ id: 'hero', name: 'HERO', title: 't-hero', icon: 'user', lore: 'lore hero', minXp: 5 });
    });

    it('starts a fresh visitor at 0 XP as the first rank', async () => {
      const r = await firstValueFrom(api.getRewards());
      expect(r).toMatchObject({
        totalXp: 0, todayXp: 0, dailyGoal: 50, dailyGoalMet: false, progressPercent: 0, stars: 0, recent: [],
      });
      expect(r.rank.id).toBe('mortal');
      expect(r.nextRank?.id).toBe('hero');
    });

    it('rewards a due review once, reports the level-up, and pays nothing for cramming a not-due card', async () => {
      const first = await firstValueFrom(api.reviewCard('c1', 'Good'));
      expect(first.reward).toMatchObject({ xpGained: 5, totalXp: 5, leveledUp: true });
      expect(first.reward!.rank.id).toBe('hero');
      expect(first.repetitions).toBe(1);

      // Same day, card no longer due: the interval jumps to 6 but there is no review payout and no mastered bonus.
      const cram = await firstValueFrom(api.reviewCard('c1', 'Easy'));
      expect(cram.intervalDays).toBe(6);
      expect(cram.reward).toBeNull();
      expect(await firstValueFrom(api.reviewCard('c1', 'Easy'))).toMatchObject({ reward: null });

      const other = await firstValueFrom(api.reviewCard('c2', 'Hard'));
      expect(other.reward).toMatchObject({ xpGained: 2, totalXp: 7, leveledUp: false });

      const r = await firstValueFrom(api.getRewards());
      expect(r).toMatchObject({ totalXp: 7, todayXp: 7 });
      expect(r.recent.map((e) => [e.kind, e.xp, e.label])).toEqual([
        ['review', 2, 'Reviewed a card'],
        ['review', 5, 'Reviewed a card'],
      ]);
      expect(localStorage.getItem('preplume-demo:xp')).toContain(`review:c1:${localToday(new Date())}`);
      // The crammed mastery is not paid later by the backfill either.
      api = setup();
      expect((await firstValueFrom(api.getRewards())).totalXp).toBe(7);
    });

    it('pays nothing for Again, and the lapsed card (due tomorrow) is not due again today', async () => {
      expect((await firstValueFrom(api.reviewCard('c1', 'Again'))).reward).toBeNull();
      expect((await firstValueFrom(api.reviewCard('c1', 'Good'))).reward).toBeNull();
      expect((await firstValueFrom(api.getRewards())).totalXp).toBe(0);
    });

    it('pays a card that is due today or overdue', async () => {
      const today = localToday(new Date());
      localStorage.setItem(
        'preplume-demo:reviews',
        JSON.stringify({
          c1: { cardId: 'c1', easeFactor: 2.5, repetitions: 1, intervalDays: 1, dueDate: today, lastReviewedUtc: yesterdayIso },
          c2: { cardId: 'c2', easeFactor: 2.5, repetitions: 1, intervalDays: 1, dueDate: '2020-01-01', lastReviewedUtc: yesterdayIso },
        }),
      );
      api = setup();
      expect((await firstValueFrom(api.reviewCard('c1', 'Good'))).reward).toMatchObject({ xpGained: 15 });
      expect((await firstValueFrom(api.reviewCard('c2', 'Good'))).reward).toMatchObject({ xpGained: 15 });
    });

    it('adds the mastered bonus when the interval first reaches 6 days', async () => {
      localStorage.setItem(
        'preplume-demo:reviews',
        JSON.stringify({ c1: { cardId: 'c1', easeFactor: 2.5, repetitions: 1, intervalDays: 1, dueDate: '2020-01-02', lastReviewedUtc: yesterdayIso } }),
      );
      api = setup();
      const res = await firstValueFrom(api.reviewCard('c1', 'Good'));
      expect(res.intervalDays).toBe(6);
      expect(res.reward).toMatchObject({ xpGained: 15, totalXp: 15 });
      const kinds = (await firstValueFrom(api.getRewards())).recent.map((e) => e.kind).sort();
      expect(kinds).toEqual(['mastered', 'review']);
    });

    it('completes a lesson with 200 and a reward once; undo and re-complete pay nothing', async () => {
      const first = await firstValueFrom(api.completeLesson('l1'));
      expect(first.reward).toMatchObject({ xpGained: 25, totalXp: 25, leveledUp: true });
      await firstValueFrom(api.uncompleteLesson('l1'));
      expect((await firstValueFrom(api.completeLesson('l1'))).reward ?? null).toBeNull();
      expect((await firstValueFrom(api.getRewards())).totalXp).toBe(25);
      const recent = (await firstValueFrom(api.getRewards())).recent;
      expect(recent[0].label).toBe('Finished lesson: One');
    });

    it('pays the daily goal bonus exactly once', async () => {
      await firstValueFrom(api.completeLesson('l1'));
      const second = await firstValueFrom(api.completeLesson('l2'));
      expect(second.reward).toMatchObject({ xpGained: 35, totalXp: 60 });
      const third = await firstValueFrom(api.completeLesson('l3'));
      expect(third.reward).toMatchObject({ xpGained: 25, totalXp: 85 });
      const r = await firstValueFrom(api.getRewards());
      expect(r).toMatchObject({ totalXp: 85, todayXp: 85, dailyGoalMet: true });
      expect(r.recent.filter((e) => e.kind === 'daily')).toEqual([
        expect.objectContaining({ xp: 10, label: 'Daily goal reached' }),
      ]);
    });

    it('does not count XP from earlier days toward today', async () => {
      localStorage.setItem(
        'preplume-demo:xp',
        JSON.stringify({ 'lesson:old': { kind: 'lesson', xp: 25, occurredUtc: yesterdayIso, sourceId: 'old' } }),
      );
      api = setup();
      expect(await firstValueFrom(api.getRewards())).toMatchObject({ totalXp: 25, todayXp: 0, dailyGoalMet: false });
    });

    const LONG = 'A properly thought-out answer.';

    it('rewards substantial answers; the session bonus needs 3+ questions, all answered', async () => {
      const created = await firstValueFrom(api.createSession({ topicIds: ['csharp', 'kafka'], questionCount: 5 }));
      expect(created.questions.length).toBe(3);
      const ids = created.questions.map((q) => q.cardId);
      const a = await firstValueFrom(api.answer(created.id, ids[0], LONG, 3));
      expect(a.reward).toMatchObject({ xpGained: 8, totalXp: 8 });
      const b = await firstValueFrom(api.answer(created.id, ids[1], '  ' + 'x'.repeat(20) + '  ', 2));
      expect(b.reward).toMatchObject({ xpGained: 8, totalXp: 16 });
      // The last answer is short (pays nothing itself) but completes the 3-question session.
      const c = await firstValueFrom(api.answer(created.id, ids[2], 'short', 2));
      expect(c.reward).toMatchObject({ xpGained: 20, totalXp: 36 });
      const kinds = (await firstValueFrom(api.getRewards())).recent.map((e) => e.kind).sort();
      expect(kinds).toEqual(['answer', 'answer', 'session']);
    });

    it('pays nothing for blank, short or whitespace-padded answers', async () => {
      const created = await firstValueFrom(api.createSession({ topicIds: ['csharp'], questionCount: 5 }));
      expect(created.questions.length).toBe(2);
      const a = await firstValueFrom(api.answer(created.id, created.questions[0].cardId, '', 3));
      expect(a.answerMarkdown).toBeTruthy();
      expect(a.reward ?? null).toBeNull();
      const b = await firstValueFrom(api.answer(created.id, created.questions[1].cardId, '     ' + 'x'.repeat(19) + '     ', 3));
      expect(b.reward ?? null).toBeNull();
      expect((await firstValueFrom(api.getRewards())).totalXp).toBe(0);
    });

    it('a two-question session never pays the session bonus', async () => {
      const created = await firstValueFrom(api.createSession({ topicIds: ['csharp'], questionCount: 5 }));
      await firstValueFrom(api.answer(created.id, created.questions[0].cardId, LONG, 3));
      const last = await firstValueFrom(api.answer(created.id, created.questions[1].cardId, LONG, 3));
      expect(last.reward).toMatchObject({ xpGained: 8, totalXp: 16 });
    });

    it('never awards Solved from the demo judge', async () => {
      const res = await firstValueFrom(api.submit('two-sum', 'class S {}'));
      expect(res.reward ?? null).toBeNull();
      expect((await firstValueFrom(api.getRewards())).totalXp).toBe(0);
    });

    it('resets a corrupt xp ledger', async () => {
      localStorage.setItem('preplume-demo:xp', '{broken');
      api = setup();
      expect((await firstValueFrom(api.getRewards())).totalXp).toBe(0);
      expect(localStorage.getItem('preplume-demo:xp')).toBe('{}');
    });

    it('credits pre-existing demo progress once, as backfill, not as today', async () => {
      const long = '2020-03-04T10:00:00.000Z';
      const text = 'A properly thought-out answer.';
      localStorage.setItem(
        'preplume-demo:reviews',
        JSON.stringify({
          c1: { cardId: 'c1', easeFactor: 2.5, repetitions: 3, intervalDays: 15, dueDate: '2020-03-19', lastReviewedUtc: long },
          c2: { cardId: 'c2', easeFactor: 2.5, repetitions: 1, intervalDays: 1, dueDate: '2020-03-05', lastReviewedUtc: long },
        }),
      );
      localStorage.setItem('preplume-demo:lessons', JSON.stringify({ l1: long }));
      localStorage.setItem(
        'preplume-demo:sessions',
        JSON.stringify([
          {
            id: 'S-1', startedUtc: long, endsUtc: long, topicIds: ['csharp'], questionCardIds: ['c1', 'c2', 'k1'],
            answers: ['c1', 'c2', 'k1'].map((cardId) => ({ cardId, answerText: text, selfScore: 3, late: false, answeredUtc: long })),
          },
          {
            // Same rules as live: short answers and a 1-question session earn nothing.
            id: 'S-2', startedUtc: long, endsUtc: long, topicIds: ['csharp'], questionCardIds: ['c1'],
            answers: [{ cardId: 'c1', answerText: 'x', selfScore: 3, late: false, answeredUtc: long }],
          },
        ]),
      );
      api = setup();
      // mastered c1 (10) + lesson l1 (25) + 3 answers (24) + session done (20); no daily goal, nothing today.
      const r = await firstValueFrom(api.getRewards());
      expect(r).toMatchObject({ totalXp: 79, todayXp: 0, dailyGoalMet: false });
      expect(r.recent.every((e) => e.occurredUtc === long)).toBe(true);
      expect(Object.keys(JSON.parse(localStorage.getItem('preplume-demo:xp')!)).every((k) => k.startsWith('backfill:'))).toBe(true);

      // Already credited: no double pay for the same achievements.
      expect((await firstValueFrom(api.completeLesson('l1'))).reward ?? null).toBeNull();
      api = setup();
      expect((await firstValueFrom(api.getRewards())).totalXp).toBe(79);
      // A review of the overdue c1 today still pays; c1 is already mastered.
      expect((await firstValueFrom(api.reviewCard('c1', 'Good'))).reward).toMatchObject({ xpGained: 5, totalXp: 84 });
    });

    it('re-credits progress after the xp ledger is corrupted', async () => {
      const long = '2020-03-04T10:00:00.000Z';
      localStorage.setItem(
        'preplume-demo:reviews',
        JSON.stringify({ c1: { cardId: 'c1', easeFactor: 2.5, repetitions: 3, intervalDays: 15, dueDate: '2020-03-19', lastReviewedUtc: long } }),
      );
      localStorage.setItem('preplume-demo:lessons', JSON.stringify({ l1: long }));
      localStorage.setItem('preplume-demo:xp', '{broken');
      api = setup();
      expect(await firstValueFrom(api.getRewards())).toMatchObject({ totalXp: 35, todayXp: 0 });
    });

    it('merges into an existing ledger without double paying live or backfilled keys', async () => {
      const long = '2020-03-04T10:00:00.000Z';
      const live = { kind: 'lesson', xp: 25, occurredUtc: yesterdayIso, sourceId: 'l1' };
      localStorage.setItem(
        'preplume-demo:xp',
        JSON.stringify({
          'lesson:l1': live,
          'backfill:lesson:l2': { kind: 'lesson', xp: 25, occurredUtc: long, sourceId: 'l2' },
        }),
      );
      localStorage.setItem('preplume-demo:lessons', JSON.stringify({ l1: long, l2: long, l3: long }));
      api = setup();
      // Only l3 is new: 25 + 25 + 25.
      expect(await firstValueFrom(api.getRewards())).toMatchObject({ totalXp: 75 });
      const ledger = JSON.parse(localStorage.getItem('preplume-demo:xp')!);
      expect(ledger['lesson:l1']).toEqual(live);
      expect(Object.keys(ledger).sort()).toEqual(['backfill:lesson:l2', 'backfill:lesson:l3', 'lesson:l1']);
    });

    it('writes nothing when there is nothing to backfill', async () => {
      await firstValueFrom(api.getRewards());
      expect(localStorage.getItem('preplume-demo:xp')).toBeNull();
      const stored = JSON.stringify({ 'lesson:l1': { kind: 'lesson', xp: 25, occurredUtc: yesterdayIso, sourceId: 'l1' } });
      localStorage.setItem('preplume-demo:xp', stored);
      localStorage.setItem('preplume-demo:lessons', JSON.stringify({ l1: yesterdayIso }));
      api = setup();
      await firstValueFrom(api.getRewards());
      expect(localStorage.getItem('preplume-demo:xp')).toBe(stored);
    });

    it('skips stored entries with non-string timestamps instead of crashing', async () => {
      const long = '2020-03-04T10:00:00.000Z';
      localStorage.setItem(
        'preplume-demo:reviews',
        JSON.stringify({
          c1: { cardId: 'c1', easeFactor: 2.5, repetitions: 3, intervalDays: 15, dueDate: '2020-03-19', lastReviewedUtc: 12345 },
          c2: { cardId: 'c2', easeFactor: 2.5, repetitions: 3, intervalDays: 15, dueDate: '2020-03-19', lastReviewedUtc: long },
        }),
      );
      localStorage.setItem('preplume-demo:lessons', JSON.stringify({ l1: null, l2: 7, l3: long }));
      localStorage.setItem(
        'preplume-demo:sessions',
        JSON.stringify([
          {
            id: 'S-1', startedUtc: long, endsUtc: long, topicIds: [], questionCardIds: ['c1', 'c2', 'k1'],
            answers: [{ cardId: 'c1', answerText: 'A properly thought-out answer.', selfScore: 3, late: false, answeredUtc: {} }],
          },
        ]),
      );
      api = setup();
      // Only c2 mastered (10) and lesson l3 (25) are credited.
      expect(await firstValueFrom(api.getRewards())).toMatchObject({ totalXp: 35 });
    });
  });

  describe('levels', () => {
    const LEVELED = {
      ...CATALOG,
      cards: [
        card('j1', 'csharp', { level: 'junior' }),
        card('m1', 'csharp', { level: 'mid' }),
        card('s1', 'csharp', { level: 'senior' }),
        card('s2', 'csharp', { level: 'senior' }),
        card('o1', 'csharp', { level: 'olympian' }),
        card('k1', 'kafka', { level: 'senior' }),
      ],
    } as unknown as DemoCatalog;

    beforeEach(() => {
      api = setup(LEVELED);
    });

    it('serves the level on every card and never a difficulty', async () => {
      const all = await firstValueFrom(api.getCards());
      expect(all.map((c) => c.level)).toEqual(['junior', 'mid', 'senior', 'senior', 'olympian', 'senior']);
      expect(all.every((c) => !('difficulty' in c))).toBe(true);
    });

    it('filters the card list and the due queue by level, like the API', async () => {
      expect((await firstValueFrom(api.getCards({ level: 'senior' }))).map((c) => c.id)).toEqual(['s1', 's2', 'k1']);
      expect((await firstValueFrom(api.getCards({ topicId: 'csharp', level: 'senior' }))).map((c) => c.id)).toEqual(['s1', 's2']);
      expect((await firstValueFrom(api.getDueCards({ level: 'olympian' }))).map((c) => c.id)).toEqual(['o1']);
      expect(await firstValueFrom(api.getDueCards({ sectionId: 'soft', level: 'junior' }))).toEqual([]);
    });

    it('rejects an unknown level with 400', async () => {
      expect(await status(firstValueFrom(api.getCards({ level: 'god' as never })))).toBe(400);
      expect(await status(firstValueFrom(api.getDueCards({ level: 'Hard' as never })))).toBe(400);
      expect(await status(firstValueFrom(api.createSession({ topicIds: ['csharp'], level: 'god' as never })))).toBe(400);
    });

    it('a session at a level uses only that level when there are enough cards', async () => {
      const created = await firstValueFrom(api.createSession({ topicIds: ['csharp'], questionCount: 2, level: 'senior' }));
      expect(created.questions.map((q) => q.cardId).sort()).toEqual(['s1', 's2']);
      expect(created.levelFilled).toBe(false);
    });

    it('fills from the adjacent levels and says so', async () => {
      const created = await firstValueFrom(api.createSession({ topicIds: ['csharp'], questionCount: 3, level: 'olympian' }));
      const ids = created.questions.map((q) => q.cardId);
      expect(ids[0]).toBe('o1');
      expect(ids.slice(1).sort()).toEqual(['s1', 's2']);
      expect(created.levelFilled).toBe(true);
    });

    it('without a level behaves as before', async () => {
      for (const level of [undefined, null]) {
        const created = await firstValueFrom(api.createSession({ topicIds: ['csharp'], questionCount: 30, level }));
        expect(created.questions).toHaveLength(5);
        expect(created.levelFilled).toBe(false);
      }
    });

    it('reports the level mix in section stats', async () => {
      const dotnet = await firstValueFrom(api.getSection('dotnet'));
      expect(dotnet.stats.levels).toEqual({ junior: 1, mid: 1, senior: 3, olympian: 1 });
    });
  });

  describe('fields (tracks)', () => {
    // Adds a coming-soon mechanical section with its own cards, like the API's TracksContent fixture.
    const FIELDS = {
      ...CATALOG,
      sections: [...CATALOG.sections, { id: 'statics', name: 'Statics', icon: 'cog', description: 'd3', track: 'mechanical' }],
      topics: [...CATALOG.topics, { id: 'beams', name: 'Beam Bending', section: 'statics', synonyms: ['beams'], profileWeight: 0 }],
      cards: [...CATALOG.cards, card('m1', 'beams'), card('m2', 'beams', { level: 'senior' })],
    } as unknown as DemoCatalog;

    let http: HttpClient;
    beforeEach(() => {
      api = setup(FIELDS);
      http = TestBed.inject(HttpClient);
    });

    const ENDPOINTS: [string, string][] = [
      ['GET', '/api/sections'],
      ['GET', '/api/cards'],
      ['GET', '/api/cards/due'],
      ['GET', '/api/progress'],
      ['POST', '/api/sessions'],
      ['POST', '/api/match'],
    ];
    const send = (method: string, url: string, track: string) =>
      firstValueFrom(
        method === 'GET'
          ? http.get(url, { params: { track } })
          : http.post(url, url.endsWith('match') ? { jobDescription: 'C#' } : { topicIds: ['csharp'] }, { params: { track } }),
      );
    async function error(p: Promise<unknown>): Promise<[number | undefined, string | undefined]> {
      try {
        await p;
        return [undefined, undefined];
      } catch (e) {
        const err = e as HttpErrorResponse;
        return [err.status, (err.error as { error?: string } | null)?.error];
      }
    }

    it.each(ENDPOINTS)('%s %s rejects coming-soon, unknown and empty tracks with 400 like the API', async (method, url) => {
      expect(await error(send(method, url, 'mechanical'))).toEqual([400, "track 'mechanical' is coming soon."]);
      expect(await error(send(method, url, 'chemistry'))).toEqual([400, 'track must be one of: software.']);
      expect(await error(send(method, url, ''))).toEqual([400, 'track must be one of: software.']);
    });

    it('accepts every track and names them all in the error when none is coming soon', async () => {
      const tracks = FIELDS.tracks.map((t) => ({ ...t, status: 'ready' as const }));
      api = setup({ ...FIELDS, tracks });
      http = TestBed.inject(HttpClient);
      expect((await firstValueFrom(api.getTracks())).map((t) => [t.id, t.status, t.cardCount])).toEqual([
        ['software', 'ready', 4],
        ['mechanical', 'ready', 3],
      ]);
      for (const [method, url] of ENDPOINTS.slice(0, 4)) {
        expect(await error(send(method, url, 'mechanical'))).toEqual([undefined, undefined]);
        expect(await error(send(method, url, 'chemistry'))).toEqual([400, 'track must be one of: software, mechanical.']);
      }
    });

    it('lists every track with card and due counts over the field plus core', async () => {
      await firstValueFrom(api.reviewCard('c1', 'Good'));
      const tracks = await firstValueFrom(api.getTracks());
      expect(tracks).toEqual([
        {
          id: 'software', name: 'Software Engineering', icon: 'code-2', accent: 'violet', description: 'sw',
          features: ['codeJudge', 'ilExplorer'], status: 'ready', cardCount: 4, dueCount: 3,
        },
        {
          id: 'mechanical', name: 'Mechanical Engineering', icon: 'cog', accent: 'orange', description: 'me',
          features: [], status: 'coming-soon', cardCount: 0, dueCount: 0,
        },
      ]);
    });

    it('filters sections, cards and the due queue to the field plus core; no track is unchanged', async () => {
      expect((await firstValueFrom(api.getSections())).map((s) => s.id)).toEqual(['dotnet', 'soft', 'statics']);
      const sections = await firstValueFrom(api.getSections('SOFTWARE'));
      expect(sections.map((s) => s.id)).toEqual(['dotnet', 'soft']);
      expect(sections.map((s) => s.track)).toEqual(['software', 'core']);
      expect((await firstValueFrom(api.getCards())).map((c) => c.id)).toEqual(['c1', 'c2', 'k1', 'b1', 'm1', 'm2']);
      expect((await firstValueFrom(api.getCards({ track: 'software' }))).map((c) => c.id)).toEqual(['c1', 'c2', 'k1', 'b1']);
      expect(await firstValueFrom(api.getCards({ track: 'software', sectionId: 'statics' }))).toEqual([]);
      expect((await firstValueFrom(api.getDueCards({ track: 'software' }))).map((c) => c.id)).toEqual(['b1', 'c1', 'c2', 'k1']);
      expect((await firstValueFrom(api.getDueCards())).map((c) => c.id)).toContain('m1');
    });

    it('filters progress topics and sections but keeps problems (code judge), lessons and the streak', async () => {
      const all = await firstValueFrom(api.getProgress());
      const sw = await firstValueFrom(api.getProgress('software'));
      expect(all.topics.map((t) => t.topicId)).toEqual(['csharp', 'kafka', 'behavioral', 'beams']);
      expect(sw.topics.map((t) => t.topicId)).toEqual(['csharp', 'kafka', 'behavioral']);
      expect(sw.sections.map((s) => s.id)).toEqual(['dotnet', 'soft']);
      expect(sw.problems).toEqual(all.problems);
      expect(sw.lessons).toEqual(all.lessons);
      expect(sw.streakDays).toBe(all.streakDays);
    });

    it('limits a new session to the field plus core; the session still opens without a track', async () => {
      const s = await firstValueFrom(api.createSession({ topicIds: ['csharp', 'beams'], questionCount: 10 }, 'software'));
      expect(new Set(s.questions.map((q) => q.topicId))).toEqual(new Set(['csharp']));
      expect((await firstValueFrom(api.getSession(s.id))).topicIds).toEqual(['csharp']);
      expect(await status(firstValueFrom(api.createSession({ topicIds: ['beams'] }, 'software')))).toBe(400);
      const jd = await firstValueFrom(api.createSession({ jobDescription: 'C# and beams', questionCount: 10 }, 'software'));
      expect(new Set(jd.questions.map((q) => q.topicId))).toEqual(new Set(['csharp', 'behavioral']));

      const old = await firstValueFrom(api.createSession({ topicIds: ['beams'], questionCount: 5 }));
      expect((await firstValueFrom(api.getSession(old.id))).questions).toHaveLength(2);
      expect((await firstValueFrom(api.answer(old.id, 'm1', 'x', 2))).shortAnswer).toBe('S m1');
    });

    it('scores only field and core topics in Job Match', async () => {
      const all = await firstValueFrom(api.match('C# and beams'));
      expect(all.gaps.map((g) => g.topicId)).toEqual(['beams']);
      const sw = await firstValueFrom(api.match('C# and beams', 'software'));
      expect(sw.gaps).toEqual([]);
      expect(sw.studyTopicIds).not.toContain('beams');
      expect(sw.coveragePercent).toBe(100);
    });

    it('accepts more than one ready track; a field without the code judge has no problems', async () => {
      const twoReady = {
        ...FIELDS,
        tracks: FIELDS.tracks.map((t) => (t.id === 'mechanical' ? { ...t, status: 'ready' } : t)),
      } as unknown as DemoCatalog;
      api = setup(twoReady);
      http = TestBed.inject(HttpClient);
      const tracks = await firstValueFrom(api.getTracks());
      expect(tracks.map((t) => [t.id, t.status, t.cardCount])).toEqual([
        ['software', 'ready', 4],
        ['mechanical', 'ready', 3],
      ]);
      expect((await firstValueFrom(api.getSections('mechanical'))).map((s) => s.id)).toEqual(['soft', 'statics']);
      expect((await firstValueFrom(api.getCards({ track: 'mechanical' }))).map((c) => c.id)).toEqual(['b1', 'm1', 'm2']);
      const mech = await firstValueFrom(api.getProgress('mechanical'));
      expect(mech.problems).toEqual([]);
      expect(mech.sections.map((s) => s.id)).toEqual(['soft', 'statics']);
      expect((await firstValueFrom(api.getProgress('software'))).problems.length).toBeGreaterThan(0);
      expect(await error(send('GET', '/api/sections', 'chemistry'))).toEqual([400, 'track must be one of: software, mechanical.']);
      const s = await firstValueFrom(api.createSession({ topicIds: ['beams'], questionCount: 5 }, 'mechanical'));
      expect(new Set(s.questions.map((q) => q.topicId))).toEqual(new Set(['beams']));
    });

    it('never filters rewards or ranks', async () => {
      await firstValueFrom(api.reviewCard('m1', 'Good'));
      const plain = await firstValueFrom(http.get('/api/rewards'));
      expect((plain as { totalXp: number }).totalXp).toBeGreaterThan(0);
      for (const track of ['software', 'mechanical', 'chemistry']) {
        expect(await firstValueFrom(http.get('/api/rewards', { params: { track } }))).toEqual(plain);
        expect(await status(firstValueFrom(http.get('/api/ranks', { params: { track } })))).toBeUndefined();
      }
    });
  });
});
