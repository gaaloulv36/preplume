import { FieldService } from '../../core/field.service';
import { fieldStub } from '../../core/field.fixtures';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { JobMatch, SessionCreatedDto } from '../../core/api.models';
import { JobMatchComponent } from './job-match.component';

const match: JobMatch = {
  strengths: [{ topicId: 'csharp', name: 'C#', mentions: 3, profileWeight: 3 }],
  gaps: [{ topicId: 'k8s', name: 'Kubernetes', mentions: 2, profileWeight: 0 }],
  studyTopicIds: ['k8s', 'csharp'],
  coveragePercent: 50,
};

/** A created session with `count` questions (the setup page asks for 10 by default). */
const created = (levelFilled: boolean, count = 10): SessionCreatedDto => ({
  id: 's1',
  startedUtc: '',
  endsUtc: '',
  questions: Array.from({ length: count }, (_, i) => ({ cardId: `c${i}`, question: `Q${i}?`, topicId: 'csharp' })),
  levelFilled,
});

function setup(api: Record<string, unknown>) {
  TestBed.configureTestingModule({
    imports: [JobMatchComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: api }, { provide: FieldService, useValue: fieldStub() }],
  });
  return TestBed.createComponent(JobMatchComponent);
}
async function settle(f: { whenStable(): Promise<unknown>; detectChanges(): void }) {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}
const q = (f: { nativeElement: unknown }, sel: string) => (f.nativeElement as HTMLElement).querySelector(sel) as HTMLElement;
function type(f: { nativeElement: unknown }, sel: string, v: string) {
  const el = q(f, sel) as HTMLInputElement;
  el.value = v;
  el.dispatchEvent(new Event('input'));
}

describe('JobMatchComponent', () => {
  it('job match renders gaps and starts session', async () => {
    const createSession = vi.fn(() => of({ id: 's1', startedUtc: '', endsUtc: '', questions: [] }));
    const f = setup({ match: () => of(match), createSession });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await settle(f);
    expect((q(f, 'button.analyze') as HTMLButtonElement).disabled).toBe(true);
    type(f, 'textarea', 'We need C# and Kubernetes');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    expect(q(f, '.coverage').textContent).toContain('50%');
    expect(q(f, '.chip.gap').textContent).toContain('Kubernetes');
    expect(q(f, '.chip.strength').textContent).toContain('C#');
    expect(q(f, '.chip.strength').className).toContain('w3');
    expect(f.nativeElement.querySelectorAll('.study li').length).toBe(2);
    q(f, 'button.start').click();
    await settle(f);
    expect(createSession).toHaveBeenCalledWith({
      jobDescription: 'We need C# and Kubernetes',
      questionCount: 10,
      minutes: 45,
    }, 'software');
    expect(navigate).toHaveBeenCalledWith(['/interview', 's1']);
  });

  it('shows friendly message when no skills found', async () => {
    const f = setup({ match: () => of({ strengths: [], gaps: [], studyTopicIds: [], coveragePercent: 0 }) });
    await settle(f);
    type(f, 'textarea', 'hello');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    expect(f.nativeElement.textContent).toContain('No known skills found');
  });

  it('shows inline error when createSession fails', async () => {
    const f = setup({ match: () => of(match), createSession: () => throwError(() => new Error('400')) });
    await settle(f);
    type(f, 'textarea', 'x');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    q(f, 'button.start').click();
    await settle(f);
    expect(q(f, '.error')).toBeTruthy();
  });

  it('shows the API error message from { error } when createSession fails', async () => {
    const f = setup({
      match: () => of(match),
      createSession: () => throwError(() => ({ error: { error: 'No questions available for the selected topics.' } })),
    });
    await settle(f);
    type(f, 'textarea', 'x');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    q(f, 'button.start').click();
    await settle(f);
    expect(q(f, '.error').textContent).toContain('No questions available for the selected topics.');
  });

  it('clamps numeric inputs and writes the clamped value back', async () => {
    const f = setup({ match: () => of(match) });
    await settle(f);
    type(f, 'textarea', 'x');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    const el = q(f, 'input.count') as HTMLInputElement;
    el.value = '99';
    el.dispatchEvent(new Event('change'));
    await settle(f);
    expect(el.value).toBe('30');
  });

  describe('interview level', () => {
    async function analyzed(createSession: unknown) {
      const f = setup({ match: () => of(match), createSession });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await settle(f);
      type(f, 'textarea', 'We need C#');
      await settle(f);
      q(f, 'button.analyze').click();
      await settle(f);
      return { f, navigate };
    }
    function choose(f: { nativeElement: unknown }, value: string) {
      const sel = q(f, 'select.level') as HTMLSelectElement;
      sel.value = value;
      sel.dispatchEvent(new Event('change'));
    }

    it('offers Mixed (default), Junior, Mid-level, Senior and Olympian', async () => {
      const { f } = await analyzed(vi.fn());
      const sel = q(f, 'select.level') as HTMLSelectElement;
      expect([...sel.options].map((o) => o.textContent?.trim())).toEqual(['Mixed', 'Junior', 'Mid-level', 'Senior', 'Olympian']);
      expect(sel.value).toBe('');
    });

    it('sends the chosen level', async () => {
      const createSession = vi.fn(() => of(created(false)));
      const { f, navigate } = await analyzed(createSession);
      choose(f, 'olympian');
      await settle(f);
      q(f, 'button.start').click();
      await settle(f);
      expect(createSession).toHaveBeenCalledWith({ jobDescription: 'We need C#', questionCount: 10, minutes: 45, level: 'olympian' }, 'software');
      expect(navigate).toHaveBeenCalledWith(['/interview', 's1']);
    });

    it('tells the interview page when levels were filled', async () => {
      const createSession = vi.fn(() => of(created(true)));
      const { f, navigate } = await analyzed(createSession);
      choose(f, 'senior');
      await settle(f);
      q(f, 'button.start').click();
      await settle(f);
      expect(navigate).toHaveBeenCalledWith(['/interview', 's1'], { queryParams: { filled: 'senior' } });
    });

    it('tells the interview page when the level session is shorter than asked', async () => {
      const createSession = vi.fn(() => of(created(true, 4)));
      const { f, navigate } = await analyzed(createSession);
      choose(f, 'olympian');
      await settle(f);
      q(f, 'button.start').click();
      await settle(f);
      expect(navigate).toHaveBeenCalledWith(['/interview', 's1'], { queryParams: { filled: 'olympian', asked: 10 } });
    });

    it('a short session without filling only passes ?asked=', async () => {
      const createSession = vi.fn(() => of(created(false, 3)));
      const { f, navigate } = await analyzed(createSession);
      choose(f, 'junior');
      await settle(f);
      q(f, 'button.start').click();
      await settle(f);
      expect(navigate).toHaveBeenCalledWith(['/interview', 's1'], { queryParams: { asked: 10 } });
    });

    it('Mixed sends no level', async () => {
      const createSession = vi.fn(() => of(created(false)));
      const { f } = await analyzed(createSession);
      choose(f, 'mid');
      choose(f, '');
      await settle(f);
      q(f, 'button.start').click();
      await settle(f);
      expect(createSession).toHaveBeenCalledWith({ jobDescription: 'We need C#', questionCount: 10, minutes: 45 }, 'software');
    });
  });
});

describe('JobMatchComponent (fields)', () => {
  function setupField(field = fieldStub()) {
    const matchFn = vi.fn(() => of(match));
    const createSession = vi.fn(() => of({ id: 's1', startedUtc: '', endsUtc: '', questions: [] }));
    TestBed.configureTestingModule({
      imports: [JobMatchComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { match: matchFn, createSession } },
        { provide: FieldService, useValue: field },
      ],
    });
    const f = TestBed.createComponent(JobMatchComponent);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    return { f, field, matchFn, createSession };
  }

  it('matches and starts sessions within the current field, re-matching when it changes', async () => {
    const { f, field, matchFn, createSession } = setupField();
    await settle(f);
    expect(matchFn).not.toHaveBeenCalled();
    type(f, 'textarea', 'We need C#');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    expect(matchFn).toHaveBeenLastCalledWith('We need C#', 'software');
    type(f, 'textarea', 'Edited but not analysed');
    await settle(f);
    field.switchTo('data');
    await settle(f);
    expect(matchFn).toHaveBeenLastCalledWith('We need C#', 'data');
    q(f, 'button.start').click();
    await settle(f);
    expect(createSession).toHaveBeenCalledWith(expect.objectContaining({ questionCount: 10, minutes: 45 }), 'data');
  });

  it('an analysis asked for before the tracks load waits, then runs once in the validated field', async () => {
    const { f, field, matchFn } = setupField(fieldStub(null));
    await settle(f);
    type(f, 'textarea', 'We need C#');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    expect(matchFn).not.toHaveBeenCalled();
    field.switchTo('mechanical');
    await settle(f);
    expect(matchFn.mock.calls).toEqual([['We need C#', 'mechanical']]);
  });

  it('an analysis waiting for the tracks shows an error if they fail to load', async () => {
    const { f, field, matchFn } = setupField(fieldStub(null));
    await settle(f);
    type(f, 'textarea', 'We need C#');
    await settle(f);
    q(f, 'button.analyze').click();
    await settle(f);
    field.failed.set(true);
    await settle(f);
    expect(matchFn).not.toHaveBeenCalled();
    expect(q(f, '[role=alert]')).toBeTruthy();
    // Retry: the tracks arrive and the same analysis runs in the validated field.
    field.switchTo('mechanical');
    q(f, 'button.field-retry').click();
    field.failed.set(false);
    await settle(f);
    expect(field.loadCalls()).toBe(1);
    expect(matchFn.mock.calls).toEqual([['We need C#', 'mechanical']]);
  });
});
