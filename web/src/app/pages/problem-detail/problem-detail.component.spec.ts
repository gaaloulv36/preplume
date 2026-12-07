import { RewardsService } from '../../core/rewards.service';
import { reward } from '../../core/rewards.fixtures';
import { Component, input, model } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CodeEditorComponent } from '../../shared/code-editor.component';
import { ApiService } from '../../core/api.service';
import { ProblemDetail, RunResult } from '../../core/api.models';
import { DEMO_MODE } from '../../demo/demo-mode';
import { ProblemDetailComponent, stripLeadingTitle } from './problem-detail.component';

@Component({ selector: 'app-code-editor', template: '<span class="stub">{{ value() }}</span>' })
class StubEditor {
  value = model<string>('');
  readOnly = input(false);
}

const detail = (over: Partial<ProblemDetail> = {}): ProblemDetail => ({
  id: 'two-sum',
  title: 'Two Sum',
  section: 'algorithms',
  pattern: 'Hashing',
  difficulty: 'Easy',
  tags: [],
  solved: false,
  descriptionMarkdown: '**desc**',
  starterCode: 'STARTER',
  methodName: 'Solve',
  visibleTests: [{ name: 't1', args: [[1, 2], 3], expected: [0, 1] }],
  lastSubmissionCode: null,
  ...over,
});
const result = (over: Partial<RunResult>): RunResult => ({ status: 'Passed', diagnostics: [], tests: [], stdout: '', ...over });

function setup(api: Record<string, unknown>, demo = false) {
  TestBed.configureTestingModule({
    imports: [ProblemDetailComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: api },
      { provide: DEMO_MODE, useValue: demo },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'two-sum' })) } },
    ],
  }).overrideComponent(ProblemDetailComponent, {
    remove: { imports: [CodeEditorComponent] },
    add: { imports: [StubEditor] },
  });
  return TestBed.createComponent(ProblemDetailComponent);
}
async function settle(f: { whenStable(): Promise<unknown>; detectChanges(): void }) {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}
const q = (f: { nativeElement: unknown }, sel: string) => (f.nativeElement as HTMLElement).querySelector(sel) as HTMLElement;

describe('stripLeadingTitle', () => {
  it('removes a leading H1 equal to the title (case/space-insensitive)', () => {
    expect(stripLeadingTitle('# Two Sum\n\nBody', 'Two Sum')).toBe('Body');
    expect(stripLeadingTitle('  #  two sum \r\nBody', 'Two Sum')).toBe('Body');
  });
  it('keeps a different H1 and non-leading headings', () => {
    expect(stripLeadingTitle('# Other\n\nBody', 'Two Sum')).toBe('# Other\n\nBody');
    expect(stripLeadingTitle('Intro\n# Two Sum', 'Two Sum')).toBe('Intro\n# Two Sum');
  });
});

describe('ProblemDetailComponent', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('problem-detail strips leading H1 equal to title', async () => {
    const f = setup({ getProblem: () => of(detail({ descriptionMarkdown: '# Two Sum\n\n**desc**' })) });
    await settle(f);
    expect((f.nativeElement as HTMLElement).querySelectorAll('h1').length).toBe(1);
    expect(q(f, '.desc h1')).toBeNull();
    expect(q(f, '.desc strong').textContent).toBe('desc');
  });

  it('draft restored from localStorage', async () => {
    localStorage.setItem('draft:two-sum', 'MY DRAFT');
    const f = setup({ getProblem: () => of(detail({ lastSubmissionCode: 'LAST' })) });
    await settle(f);
    expect(q(f, '.stub').textContent).toBe('MY DRAFT');
  });

  it('prefers lastSubmissionCode over starter, shows examples', async () => {
    const f = setup({ getProblem: () => of(detail({ lastSubmissionCode: 'LAST' })) });
    await settle(f);
    expect(q(f, '.stub').textContent).toBe('LAST');
    expect(q(f, '.examples').textContent).toContain('[[1,2],3]');
    expect(q(f, '.desc strong').textContent).toBe('desc');
  });

  it('starts from starter code', async () => {
    const f = setup({ getProblem: () => of(detail()) });
    await settle(f);
    expect(q(f, '.stub').textContent).toBe('STARTER');
  });

  it('submit shows diagnostics for CompileError', async () => {
    const submit = vi.fn((_id: string, _code: string) =>
      of(result({ status: 'CompileError', diagnostics: [{ line: 3, column: 5, message: 'oops' }] })),
    );
    const f = setup({ getProblem: () => of(detail()), submit });
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(submit).toHaveBeenCalledWith('two-sum', 'STARTER');
    expect(q(f, '.results .badge').textContent).toContain('CompileError');
    expect(q(f, '.diagnostics').textContent).toContain('3:5 oops');
  });

  it('hidden test shows no expected value', async () => {
    const tests = [
      { name: 'h1', passed: false, hidden: true, actualJson: 'ACT', expectedJson: 'SECRET', error: null, elapsedMs: 1 },
      { name: 'v1', passed: true, hidden: false, actualJson: '[0,1]', expectedJson: '[0,1]', error: null, elapsedMs: 1 },
    ];
    const f = setup({ getProblem: () => of(detail()), submit: () => of(result({ status: 'Failed', tests })) });
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    const hidden = q(f, '.test.hidden');
    expect(hidden.textContent).toContain('hidden');
    expect(hidden.textContent).toContain('✗');
    expect(hidden.textContent).not.toContain('SECRET');
    expect(hidden.textContent).not.toContain('ACT');
    expect(q(f, '.test:not(.hidden)').textContent).toContain('[0,1]');
  });

  it('submit failure shows inline error and re-enables the button', async () => {
    const f = setup({ getProblem: () => of(detail()), submit: () => throwError(() => new Error('x')) });
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(q(f, '.error')).toBeTruthy();
    expect((q(f, 'button.submit') as HTMLButtonElement).disabled).toBe(false);
  });

  it('reveal solution asks for confirmation', async () => {
    const getSolution = vi.fn(() => of({ code: 'SOLUTION' }));
    const f = setup({ getProblem: () => of(detail()), submit: () => of(result({})), getSolution });
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    q(f, 'button.reveal').click();
    await settle(f);
    expect(getSolution).not.toHaveBeenCalled();
    confirmSpy.mockReturnValue(true);
    q(f, 'button.reveal').click();
    await settle(f);
    expect(q(f, '.solution .stub').textContent).toBe('SOLUTION');
  });

  it('demo mode: Crashed notice shows as neutral info, without badge or Reveal solution', async () => {
    const notice = "The code judge runs only in the full Preplume app.";
    const f = setup({ getProblem: () => of(detail()), submit: () => of(result({ status: 'Crashed', stdout: notice })) }, true);
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(q(f, '.demo-notice').textContent).toContain(notice);
    expect(q(f, '.results app-badge')).toBeNull();
    expect(q(f, 'button.reveal')).toBeNull();
  });

  it('demo mode: hides Reveal solution for other results too', async () => {
    const f = setup({ getProblem: () => of(detail()), submit: () => of(result({ status: 'Failed' })) }, true);
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(q(f, '.results app-badge')).not.toBeNull();
    expect(q(f, 'button.reveal')).toBeNull();
  });

  it('real app: Crashed keeps the badge and Reveal solution', async () => {
    const f = setup({ getProblem: () => of(detail()), submit: () => of(result({ status: 'Crashed', stdout: 'boom' })) });
    await settle(f);
    q(f, 'button.submit').click();
    await settle(f);
    expect(q(f, '.demo-notice')).toBeNull();
    expect(q(f, '.results app-badge').textContent).toContain('Crashed');
    expect(q(f, 'button.reveal')).not.toBeNull();
  });

  it('reset to starter clears draft after confirm', async () => {
    localStorage.setItem('draft:two-sum', 'MY DRAFT');
    const f = setup({ getProblem: () => of(detail()) });
    await settle(f);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    q(f, 'button.reset').click();
    await settle(f);
    expect(localStorage.getItem('draft:two-sum')).toBeNull();
    expect(q(f, '.stub').textContent).toBe('STARTER');
  });

  it('passes the submit reward to the rewards service', async () => {
    const r = reward({ xpGained: 40 });
    const f = setup({ getProblem: () => of(detail()), submit: () => of({ ...result({ status: 'Passed' }), reward: r }) });
    await settle(f);
    const handle = vi.spyOn(TestBed.inject(RewardsService), 'handle').mockImplementation(() => {});
    q(f, 'button.submit').click();
    await settle(f);
    expect(handle).toHaveBeenCalledWith(r);
  });
});
