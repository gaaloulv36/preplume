import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Difficulty, ProblemSummary } from '../../core/api.models';
import { BadgeComponent, BadgeTone } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

const SECTIONS: Record<string, string> = {
  algorithms: 'Algorithms',
  'dotnet-internals': '.NET Internals',
};

@Component({
  selector: 'app-problems',
  imports: [RouterLink, PageHeaderComponent, BadgeComponent, EmptyStateComponent, SkeletonComponent, IconComponent],
  template: `
    <app-page-header [title]="heading()" [subtitle]="subtitle()" />
    <div class="filters">
      <label>Difficulty
        <select class="difficulty" (change)="difficulty.set($any($event.target).value)">
          <option value="">All</option>
          @for (d of difficulties; track d) { <option [value]="d">{{ d }}</option> }
        </select>
      </label>
      <label>Pattern
        <select class="pattern" (change)="pattern.set($any($event.target).value)">
          <option value="">All</option>
          @for (p of patterns(); track p) { <option [value]="p">{{ p }}</option> }
        </select>
      </label>
      <label>Status
        <select class="solved" (change)="solved.set($any($event.target).value)">
          <option value="">All</option>
          <option value="solved">Solved</option>
          <option value="unsolved">Unsolved</option>
        </select>
      </label>
    </div>
    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (loadFailed()) {
      <p class="error" role="alert">Could not load problems.</p>
    } @else if (filtered().length === 0) {
      <app-empty-state icon="inbox" title="No problems match" message="Try a different difficulty, pattern or status filter." />
    } @else {
      <div class="table-scroll">
      <table>
        <thead>
          <tr><th>Solved</th><th>Title</th><th>Difficulty</th><th>Pattern</th></tr>
        </thead>
        <tbody>
          @for (p of filtered(); track p.id) {
            <tr>
              <td class="solved-col">@if (p.solved) { <app-icon name="circle-check" [size]="18" /> <span class="visually-hidden">✓ solved</span> }</td>
              <td><a [routerLink]="['/problems', p.id]">{{ p.title }}</a></td>
              <td><app-badge [tone]="tone(p.difficulty)">{{ p.difficulty }}</app-badge></td>
              <td class="muted">{{ p.pattern }}</td>
            </tr>
          }
        </tbody>
      </table>
      </div>
    }
  `,
  styles: `
    .filters { display: flex; gap: var(--space-4); margin-bottom: var(--space-5); flex-wrap: wrap; }
    label { display: flex; gap: var(--space-2); align-items: center; color: var(--text-muted); font-size: var(--text-sm); }
    .solved-col { color: var(--good); width: 4rem; }
    td a { font-weight: 500; }
    .error { color: var(--warn); }
  `,
})
export class ProblemsComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly difficulties: Difficulty[] = ['Easy', 'Medium', 'Hard'];
  protected readonly section = signal('algorithms');
  protected readonly heading = computed(() => SECTIONS[this.section()]);
  protected readonly subtitle = computed(() => {
    const n = this.problems().length;
    const solved = this.problems().filter(p => p.solved).length;
    return this.loading() || this.loadFailed() ? undefined : `${solved} of ${n} solved`;
  });
  protected readonly problems = signal<ProblemSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);

  protected readonly difficulty = signal('');
  protected readonly pattern = signal('');
  protected readonly solved = signal('');

  protected readonly patterns = computed(() =>
    [...new Set(this.problems().map(p => p.pattern))].sort((a, b) => a.localeCompare(b)),
  );
  protected readonly filtered = computed(() =>
    this.problems().filter(
      p =>
        (!this.difficulty() || p.difficulty === this.difficulty()) &&
        (!this.pattern() || p.pattern === this.pattern()) &&
        (!this.solved() || (this.solved() === 'solved') === p.solved),
    ),
  );

  private requestSeq = 0;

  protected tone(d: Difficulty): BadgeTone {
    return d === 'Easy' ? 'good' : d === 'Medium' ? 'warn' : 'bad';
  }

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const raw = params.get('section') ?? '';
      this.load(Object.hasOwn(SECTIONS, raw) ? raw : 'algorithms');
    });
  }

  private load(section: string): void {
    const seq = ++this.requestSeq;
    this.section.set(section);
    this.pattern.set('');
    this.loading.set(true);
    this.loadFailed.set(false);
    this.api.getProblems(section).subscribe({
      next: list => {
        if (seq !== this.requestSeq) return;
        this.problems.set(list);
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.requestSeq) return;
        this.problems.set([]);
        this.loading.set(false);
        this.loadFailed.set(true);
      },
    });
  }
}
