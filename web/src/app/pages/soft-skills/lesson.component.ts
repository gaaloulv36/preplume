import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, startWith, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { LessonDetailDto } from '../../core/api.models';
import { MarkdownPipe } from '../../shared/markdown.pipe';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

type State = { status: 'loading' } | { status: 'ok'; lesson: LessonDetailDto } | { status: 'missing' } | { status: 'error' };

/** Reading view for one lesson with completion tracking and prev/next navigation. */
@Component({
  selector: 'app-lesson',
  imports: [RouterLink, MarkdownPipe, BadgeComponent, EmptyStateComponent, IconComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state(); as s) {
      @switch (s.status) {
        @case ('loading') {
          <div class="reader"><app-skeleton [lines]="8" /></div>
        }
        @case ('missing') {
          <app-empty-state icon="book-open" title="Lesson not found" message="That lesson does not exist.">
            <a class="btn" routerLink="/soft-skills">Back to lessons</a>
          </app-empty-state>
        }
        @case ('error') {
          <p class="error" role="alert">Could not load this lesson. Is the backend running on :5080?</p>
        }
        @case ('ok') {
          <article class="reader">
            <a class="back" routerLink="/soft-skills"><app-icon name="arrow-right" class="flip" [size]="14" /> All lessons</a>
            <header>
              <h1>{{ s.lesson.title }}</h1>
              <div class="meta">
                <span>{{ s.lesson.minutes }} min read</span>
                @if (completed()) {
                  <app-badge tone="good"><app-icon name="circle-check" [size]="12" /> Completed</app-badge>
                }
              </div>
            </header>

            <div class="prose" [innerHTML]="s.lesson.markdown | markdown"></div>

            @if (s.lesson.relatedTopicIds.length > 0) {
              <a class="btn btn-secondary practice" routerLink="/questions/study"
                 [queryParams]="{ topic: s.lesson.relatedTopicIds[0], mode: 'all' }">Practice related questions</a>
            }

            <footer class="footer">
              @if (error()) {
                <p class="error" role="alert">{{ error() }}</p>
              }
              <div class="bar">
                <div class="side">
                  @if (s.lesson.prevId) {
                    <a class="btn btn-ghost" [routerLink]="['/soft-skills', s.lesson.prevId]">Previous</a>
                  }
                </div>
                <button type="button" class="btn" [class.btn-secondary]="completed()" [disabled]="busy()" (click)="toggle(s.lesson)">
                  @if (completed()) { Completed ✓ (undo) } @else { Mark as complete }
                </button>
                <div class="side end">
                  @if (s.lesson.nextId) {
                    <a class="btn btn-ghost" [routerLink]="['/soft-skills', s.lesson.nextId]">Next</a>
                  }
                </div>
              </div>
            </footer>
          </article>
        }
      }
    }
  `,
  styles: `
    .reader { max-width: 72ch; margin: 0 auto; }
    .back { display: inline-flex; align-items: center; gap: var(--space-1); margin-bottom: var(--space-4); color: var(--text-muted); font-size: var(--text-sm); }
    .back:hover { color: var(--accent); text-decoration: none; }
    .flip { display: inline-flex; transform: rotate(180deg); }
    h1 { margin: 0; font-size: var(--text-2xl); font-weight: 700; letter-spacing: -0.02em; line-height: 1.2; }
    .meta { display: flex; align-items: center; gap: var(--space-3); margin-top: var(--space-2); color: var(--text-muted); font-size: var(--text-sm); }
    .prose { margin-top: var(--space-6); line-height: 1.75; font-size: 1.0625rem; }
    .prose :is(h2, h3) { line-height: 1.3; letter-spacing: -0.01em; }
    .prose h2 { margin: 2.2em 0 0.6em; font-size: 1.4rem; padding-bottom: var(--space-2); border-bottom: 1px solid var(--border); }
    .prose h3 { margin: 1.8em 0 0.5em; font-size: 1.15rem; }
    .prose p { margin: 0 0 1.1em; }
    .prose :is(ul, ol) { margin: 0 0 1.2em; padding-left: 1.4em; }
    .prose li { margin: 0.35em 0; }
    .prose li::marker { color: var(--accent); }
    .prose blockquote {
      margin: 1.4em 0; padding: var(--space-3) var(--space-4);
      border-left: 3px solid var(--accent); border-radius: 0 var(--radius-md) var(--radius-md) 0;
      background: var(--accent-soft); color: var(--text);
    }
    .prose blockquote > :last-child { margin-bottom: 0; }
    .prose table { width: 100%; margin: 1.4em 0; border-collapse: collapse; font-size: var(--text-sm); display: block; overflow-x: auto; }
    .prose :is(th, td) { padding: var(--space-2) var(--space-3); border: 1px solid var(--border); text-align: left; vertical-align: top; }
    .prose th { background: var(--surface-2); font-weight: 600; }
    .prose code { padding: 0.1em 0.35em; border-radius: var(--radius-sm, 4px); background: var(--surface-2); font-size: 0.9em; }
    .prose pre { overflow-x: auto; padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); background: var(--surface-2); }
    .prose pre code { padding: 0; background: none; }
    .prose hr { border: 0; border-top: 1px solid var(--border); margin: 2em 0; }
    .practice { margin-top: var(--space-4); }
    .footer { position: sticky; bottom: 0; margin-top: var(--space-8); padding: var(--space-3) 0; background: var(--bg); border-top: 1px solid var(--border); }
    .bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: var(--space-3); }
    .side.end { text-align: right; }
    .error { color: var(--warn); margin: 0 0 var(--space-2); }
  `,
})
export class LessonComponent {
  private readonly api = inject(ApiService);

  private readonly override = signal<{ id: string; value: boolean } | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly state = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map(p => p.get('lessonId') ?? ''),
      tap(() => {
        this.override.set(null);
        this.error.set(null);
        this.scrollTop();
      }),
      switchMap(id =>
        this.api.getLesson(id).pipe(
          map((lesson): State => ({ status: 'ok', lesson })),
          catchError((e: { status?: number }): [State] => [{ status: e?.status === 404 ? 'missing' : 'error' }]),
          startWith<State>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as State },
  );

  protected readonly completed = computed(() => {
    const s = this.state();
    if (s.status !== 'ok') return false;
    const o = this.override();
    return o && o.id === s.lesson.id ? o.value : s.lesson.completed;
  });

  protected toggle(lesson: LessonDetailDto): void {
    if (this.busy()) return;
    const target = !this.completed();
    this.busy.set(true);
    this.error.set(null);
    this.override.set({ id: lesson.id, value: target });
    const call = target ? this.api.completeLesson(lesson.id) : this.api.uncompleteLesson(lesson.id);
    call.subscribe({
      next: () => this.busy.set(false),
      error: () => {
        this.override.set({ id: lesson.id, value: !target });
        this.busy.set(false);
        this.error.set('Could not save your progress. Please try again.');
      },
    });
  }

  private scrollTop(): void {
    try {
      window.scrollTo?.({ top: 0 });
      document.querySelector('main')?.scrollTo?.({ top: 0 });
    } catch {
      /* non-browser environments */
    }
  }
}
