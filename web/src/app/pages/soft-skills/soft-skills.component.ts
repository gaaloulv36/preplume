import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LessonSummaryDto, SectionStatsDto } from '../../core/api.models';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { ProgressRingComponent } from '../../shared/ui/progress-ring.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

type State = { status: 'loading' } | { status: 'ok'; lessons: LessonSummaryDto[] } | { status: 'error' };

/** Soft-skills hub: progress hero, practice entry and the ordered lesson grid. */
@Component({
  selector: 'app-soft-skills',
  imports: [RouterLink, IconComponent, ProgressRingComponent, SkeletonComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state(); as s) {
      @switch (s.status) {
        @case ('loading') {
          <app-skeleton [lines]="6" />
        }
        @case ('error') {
          <p class="error" role="alert">Could not load the lessons. Is the backend running on :5080?</p>
        }
        @case ('ok') {
          <section class="hero">
            <div class="intro">
              <h1>Soft skills</h1>
              <p class="lead">Short, practical lessons on telling your story, negotiating and handling the people side of interviews.</p>
              <div class="actions">
                @if (next(); as n) {
                  <a class="btn continue" [routerLink]="['/soft-skills', n.id]">
                    {{ completedCount() > 0 ? 'Continue' : 'Start' }}: {{ n.title }} <app-icon name="arrow-right" [size]="16" />
                  </a>
                }
                <a class="btn btn-secondary" routerLink="/questions/study" [queryParams]="{ section: 'soft', mode: 'due' }">Practice behavioral questions</a>
              </div>
              @if (practice(); as p) {
                <p class="practice-stats">
                  <span [class.has-due]="p.dueToday > 0">{{ p.dueToday }} due today</span>
                  <span aria-hidden="true">·</span>
                  <span>{{ p.mastered }} mastered</span>
                </p>
              }
            </div>
            <div class="ring">
              <app-progress-ring [percent]="percent()" [size]="96" [tone]="percent() === 100 ? 'good' : 'accent'" />
              <span class="ring-label">{{ completedCount() }} of {{ s.lessons.length }} lessons</span>
            </div>
          </section>

          @if (sorted().length === 0) {
            <app-empty-state icon="book-open" title="No lessons yet" message="Lessons will appear here once they are added." />
          } @else {
            <ol class="grid">
              @for (l of sorted(); track l.id) {
                <li>
                  <a class="lesson-card" [class.is-done]="l.completed" [routerLink]="['/soft-skills', l.id]">
                    <span class="num">{{ l.order }}</span>
                    <div class="body">
                      <h3>{{ l.title }}</h3>
                      <span class="summary">{{ l.summary }}</span>
                      <span class="meta">{{ l.minutes }} min</span>
                    </div>
                    @if (l.completed) {
                      <span class="done" role="img" aria-label="Completed"><app-icon name="circle-check" [size]="22" /></span>
                    }
                  </a>
                </li>
              }
            </ol>
          }
        }
      }
    }
  `,
  styles: `
    .hero {
      display: flex; align-items: center; justify-content: space-between; gap: var(--space-6);
      padding: var(--space-6); margin-bottom: var(--space-6);
      border-radius: var(--radius-lg); border: 1px solid var(--border);
      background: linear-gradient(135deg, var(--accent-soft), var(--surface) 70%);
    }
    .intro { min-width: 0; }
    h1 { margin: 0; font-size: var(--text-2xl); font-weight: 700; letter-spacing: -0.02em; }
    .lead { margin: var(--space-2) 0 var(--space-4); color: var(--text-muted); max-width: 60ch; }
    .actions { display: flex; gap: var(--space-2); flex-wrap: wrap; }
    .actions .btn { display: inline-flex; align-items: center; gap: var(--space-2); }
    .practice-stats { margin: var(--space-3) 0 0; display: flex; gap: var(--space-2); color: var(--text-muted); font-size: var(--text-sm); }
    .has-due { color: var(--warn); font-weight: 600; }
    .ring { display: flex; flex-direction: column; align-items: center; gap: var(--space-2); flex: none; }
    .ring-label { font-size: var(--text-sm); color: var(--text-muted); white-space: nowrap; }
    .grid { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); }
    .lesson-card {
      position: relative; display: flex; gap: var(--space-3); height: 100%;
      padding: var(--space-4); border-radius: var(--radius-md);
      background: var(--surface); border: 1px solid var(--border); color: inherit;
      transition: border-color 150ms ease, transform 150ms ease;
    }
    .lesson-card:hover { border-color: var(--accent); text-decoration: none; transform: translateY(-1px); }
    .lesson-card.is-done .num { background: color-mix(in srgb, var(--good) 16%, transparent); color: var(--good); }
    .num {
      display: grid; place-items: center; flex: none; width: 34px; height: 34px; border-radius: 50%;
      font-weight: 700; font-size: var(--text-sm); color: var(--accent); background: var(--accent-soft);
    }
    .body { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; padding-right: var(--space-5); }
    h3 { margin: 0; font-size: var(--text-base); font-weight: 650; }
    .summary { color: var(--text-muted); font-size: var(--text-sm); line-height: 1.5; }
    .meta { margin-top: var(--space-1); font-size: var(--text-xs); color: var(--text-muted); }
    .done { position: absolute; top: var(--space-3); right: var(--space-3); display: inline-flex; color: var(--good); }
    .error { color: var(--warn); }
    @media (max-width: 720px) { .hero { flex-direction: column-reverse; align-items: flex-start; } }
    @media (prefers-reduced-motion: reduce) { .lesson-card { transition: none; } .lesson-card:hover { transform: none; } }
  `,
})
export class SoftSkillsComponent {
  private readonly api = inject(ApiService);

  protected readonly state = toSignal(
    this.api.getLessons().pipe(
      map((lessons): State => ({ status: 'ok', lessons })),
      catchError((): [State] => [{ status: 'error' }]),
    ),
    { initialValue: { status: 'loading' } as State },
  );

  /** Practice stats are a nicety: a failure just hides them. */
  protected readonly practice = toSignal(
    this.api.getSection('soft').pipe(
      map((s): SectionStatsDto | null => s.stats),
      catchError(() => of(null)),
    ),
    { initialValue: null },
  );

  protected readonly sorted = computed(() => {
    const s = this.state();
    return s.status === 'ok' ? [...s.lessons].sort((a, b) => a.order - b.order) : [];
  });
  protected readonly completedCount = computed(() => this.sorted().filter(l => l.completed).length);
  protected readonly percent = computed(() => {
    const total = this.sorted().length;
    return total ? Math.round((100 * this.completedCount()) / total) : 0;
  });
  protected readonly next = computed(() => this.sorted().find(l => !l.completed) ?? null);
}
