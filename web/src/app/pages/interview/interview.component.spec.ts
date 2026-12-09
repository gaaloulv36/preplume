import { RewardsService } from '../../core/rewards.service';
import { reward } from '../../core/rewards.fixtures';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { SessionDetailDto } from '../../core/api.models';
import { InterviewComponent } from './interview.component';

const NOW = new Date('2026-01-01T10:00:00Z');
const session = (over: Partial<SessionDetailDto> = {}): SessionDetailDto => ({
  id: 's1',
  startedUtc: '2026-01-01T10:00:00Z',
  endsUtc: '2026-01-01T10:45:00Z',
  topicIds: ['a', 'b'],
  questions: [
    { cardId: 'c1', question: 'Q1?', topicId: 'a' },
    { cardId: 'c2', question: 'Q2?', topicId: 'b' },
  ],
  answers: [],
  averageScore: null,
  ...over,
});

function setup(api: Record<string, unknown>, query: Record<string, string> = {}) {
  TestBed.configureTestingModule({
    imports: [InterviewComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: api },
      {
        provide: ActivatedRoute,
        useValue: { paramMap: of(convertToParamMap({ id: 's1' })), queryParamMap: of(convertToParamMap(query)) },
      },
    ],
  });
  return TestBed.createComponent(InterviewComponent);
}
async function settle(f: { whenStable(): Promise<unknown>; detectChanges(): void }) {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}
const q = (f: { nativeElement: unknown }, sel: string) => (f.nativeElement as HTMLElement).querySelector(sel) as HTMLElement;

describe('InterviewComponent', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('interview reveals model answer after submit', async () => {
    const answer = vi.fn(() => of({ shortAnswer: 'short c1', answerMarkdown: '**model c1**' }));
    const f = setup({ getSession: () => of(session()), answer });
    await settle(f);
    expect(q(f, '.question').textContent).toContain('Q1?');
    expect(q(f, '.model-answer')).toBeNull();
    const ta = q(f, 'textarea') as HTMLTextAreaElement;
    ta.value = 'my answer';
    ta.dispatchEvent(new Event('input'));
    await settle(f);
    expect((q(f, 'button.submit') as HTMLButtonElement).disabled).toBe(true); // needs a score
    (f.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('button.score')[3].click();
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(answer).toHaveBeenCalledWith('s1', 'c1', 'my answer', 3);
    expect(q(f, '.model-answer strong').textContent).toBe('model c1');
    const say = q(f, '.model-answer app-say-this');
    expect(say.textContent).toContain('Say this');
    expect(say.textContent).toContain('short c1');
    const label = q(f, '.model-answer .full-label');
    expect(label.textContent?.trim()).toBe('Full answer');
    expect(say.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(label.compareDocumentPosition(q(f, '.model-answer .prose')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    q(f, 'button.next').click();
    await settle(f);
    expect(q(f, '.question').textContent).toContain('Q2?');
    expect(q(f, '.model-answer')).toBeNull();
  });

  it('empty model answer still shows Next and advances', async () => {
    const f = setup({ getSession: () => of(session()), answer: () => of({ answerMarkdown: '' }) });
    await settle(f);
    (f.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('button.score')[1].click();
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(q(f, '.model-answer').textContent).toContain('No model answer');
    expect(q(f, '.model-answer app-say-this')).toBeNull();
    q(f, 'button.next').click();
    await settle(f);
    expect(q(f, '.question').textContent).toContain('Q2?');
  });

  it('interview countdown turns late after end', async () => {
    const f = setup({ getSession: () => of(session()) });
    await settle(f);
    expect(q(f, '.countdown').textContent).toContain('45:00');
    expect(q(f, '.countdown').classList.contains('late')).toBe(false);
    vi.advanceTimersByTime(46 * 60_000);
    await settle(f);
    expect(q(f, '.countdown').textContent).toContain('Over time');
    expect(q(f, '.countdown').classList.contains('late')).toBe(true);
    expect((q(f, 'textarea') as HTMLTextAreaElement).disabled).toBe(false);
  });

  it('summary shows average and per-topic scores', async () => {
    const ans = (cardId: string, selfScore: number, topicId: string) => ({
      cardId,
      answerText: 'x',
      selfScore,
      late: false,
      answeredUtc: '2026-01-01T10:01:00Z',
      topicId,
    });
    const f = setup({ getSession: () => of(session({ answers: [ans('c1', 4, 'a'), ans('c2', 2, 'b')] })) });
    await settle(f);
    expect(q(f, '.summary .avg').textContent).toContain('3.0');
    const links = (f.nativeElement as HTMLElement).querySelectorAll('.summary a.topic');
    expect(links.length).toBe(2);
    expect(links[0].getAttribute('href')).toBe('/questions/study?topic=a&mode=due');
  });

  it('shows error when session fails to load', async () => {
    const f = setup({
      getSession: () => {
        throw new Error('x');
      },
    });
    await settle(f);
    expect(q(f, 'app-empty-state').textContent).toContain('Could not load this interview');
  });

  it('passes the answer reward to the rewards service', async () => {
    const r = reward({ xpGained: 8 });
    const f = setup({ getSession: () => of(session()), answer: () => of({ answerMarkdown: 'x', reward: r }) });
    await settle(f);
    const handle = vi.spyOn(TestBed.inject(RewardsService), 'handle').mockImplementation(() => {});
    (f.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('button.score')[2].click();
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(handle).toHaveBeenCalledWith(r);
  });

  it('shows a notice when the level had to be filled from nearby levels', async () => {
    const f = setup({ getSession: () => of(session()) }, { filled: 'olympian' });
    await settle(f);
    const note = q(f, '.level-note');
    expect(note.textContent).toContain('Not enough Olympian questions');
    expect(note.getAttribute('role')).toBe('status');
  });

  it('says so when the level session is shorter than asked for', async () => {
    const f = setup({ getSession: () => of(session()) }, { asked: '10' });
    await settle(f);
    const note = q(f, '.short-note');
    expect(note.textContent).toContain('Only 2 questions were available for these topics, fewer than the 10 you asked for.');
    expect(note.getAttribute('role')).toBe('status');
  });

  it('uses the singular for a one-question short session', async () => {
    const one = session({ questions: [{ cardId: 'c1', question: 'Q1?', topicId: 'a' }] });
    const f = setup({ getSession: () => of(one) }, { asked: '5' });
    await settle(f);
    expect(q(f, '.short-note').textContent).toContain('Only 1 question was available for these topics, fewer than the 5 you asked for.');
  });

  it('shows no short notice when the session has what was asked, or ?asked= is not a number', async () => {
    let f = setup({ getSession: () => of(session()) }, { asked: '2' });
    await settle(f);
    expect(q(f, '.short-note')).toBeNull();
    TestBed.resetTestingModule();
    f = setup({ getSession: () => of(session()) }, { asked: 'lots' });
    await settle(f);
    expect(q(f, '.short-note')).toBeNull();
  });

  it('shows no level notice normally, or for an unknown level', async () => {
    let f = setup({ getSession: () => of(session()) });
    await settle(f);
    expect(q(f, '.level-note')).toBeNull();
    TestBed.resetTestingModule();
    f = setup({ getSession: () => of(session()) }, { filled: 'god' });
    await settle(f);
    expect(q(f, '.level-note')).toBeNull();
  });
});
