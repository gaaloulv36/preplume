import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ProblemSummary } from '../../core/api.models';
import { ProblemsComponent } from './problems.component';

const p = (id: string, difficulty: ProblemSummary['difficulty'], pattern: string, solved = false): ProblemSummary => ({
  id,
  title: `Title ${id}`,
  section: 'algorithms',
  pattern,
  difficulty,
  tags: [],
  solved,
});
const data = [p('a', 'Easy', 'Hashing', true), p('b', 'Hard', 'Graphs'), p('c', 'Easy', 'Graphs')];

function setup(query: Record<string, string> = {}, getProblems = vi.fn((_s?: string) => of(data))) {
  const q = new BehaviorSubject(convertToParamMap(query));
  TestBed.configureTestingModule({
    imports: [ProblemsComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: { getProblems } },
      { provide: ActivatedRoute, useValue: { queryParamMap: q } },
    ],
  });
  return { f: TestBed.createComponent(ProblemsComponent), q, getProblems };
}
async function settle(f: { whenStable(): Promise<unknown>; detectChanges(): void }) {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}
const rows = (el: HTMLElement) => Array.from(el.querySelectorAll('tbody tr')).map(r => r.textContent ?? '');
function choose(el: HTMLElement, sel: string, value: string) {
  const s = el.querySelector(sel) as HTMLSelectElement;
  s.value = value;
  s.dispatchEvent(new Event('change'));
}

describe('ProblemsComponent', () => {
  it('list filters by difficulty', async () => {
    const { f } = setup({ section: 'algorithms' });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(rows(el).length).toBe(3);
    choose(el, 'select.difficulty', 'Hard');
    await settle(f);
    expect(rows(el).length).toBe(1);
    expect(rows(el)[0]).toContain('Title b');
  });

  it('filters by pattern (options derived) and solved', async () => {
    const { f } = setup({ section: 'algorithms' });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    const opts = Array.from(el.querySelectorAll('select.pattern option')).map(o => (o as HTMLOptionElement).value);
    expect(opts).toEqual(['', 'Graphs', 'Hashing']);
    choose(el, 'select.pattern', 'Graphs');
    await settle(f);
    expect(rows(el).length).toBe(2);
    choose(el, 'select.solved', 'solved');
    await settle(f);
    expect(rows(el).length).toBe(0);
    choose(el, 'select.pattern', '');
    await settle(f);
    expect(rows(el).length).toBe(1);
    expect(rows(el)[0]).toContain('✓');
  });

  it('does not treat Object.prototype keys as sections', async () => {
    const { f, getProblems } = setup({ section: 'toString' });
    await settle(f);
    expect(getProblems).toHaveBeenCalledWith('algorithms');
  });

  it('defaults unknown section to algorithms and reacts to query changes', async () => {
    const { f, q, getProblems } = setup({ section: 'bogus' });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(getProblems).toHaveBeenCalledWith('algorithms');
    expect(el.querySelector('h1')?.textContent).toContain('Algorithms');
    q.next(convertToParamMap({ section: 'dotnet-internals' }));
    await settle(f);
    expect(getProblems).toHaveBeenLastCalledWith('dotnet-internals');
    expect(el.querySelector('h1')?.textContent).toContain('.NET Internals');
  });
});
