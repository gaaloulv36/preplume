import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ProblemSummary, ProgressDto, SessionSummaryDto } from '../../core/api.models';
import { CODE_JUDGE, FieldService } from '../../core/field.service';
import { BadgeComponent, BadgeTone } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { FieldRetryComponent } from '../../shared/ui/field-retry.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';
import { StatTileComponent } from '../../shared/ui/stat-tile.component';
import { NextRowComponent } from './next-row.component';
import { FieldTagComponent } from './field-tag.component';
import { RankHeroComponent } from './rank-hero.component';
import { SectionCardComponent } from './section-card.component';

/** Request state: undefined while loading, then data or an error flag. */
interface Loaded<T> {
  data: T | undefined;
  error: boolean;
}

/** Display names and icons of the problem sections (ids come from the API). */
const PROBLEM_SECTIONS: Record<string, { name: string; icon: string }> = {
  algorithms: { name: 'Algorithms', icon: 'binary' },
  'dotnet-internals': { name: '.NET Internals', icon: 'cpu' },
};

const SOFT = 'soft';

/** Greeting for a local hour: 5-11 morning, 12-17 afternoon, otherwise evening. */
export function greetingFor(hour: number): string {
  if (hour >= 5 && hour <= 11) return 'Good morning';
  if (hour >= 12 && hour <= 17) return 'Good afternoon';
  return 'Good evening';
}

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink, DatePipe, DecimalPipe, PageHeaderComponent, StatTileComponent, ProgressBarComponent,
    BadgeComponent, EmptyStateComponent, SkeletonComponent, IconComponent, NextRowComponent, SectionCardComponent,
    RankHeroComponent, FieldTagComponent, FieldRetryComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  // Error-state pattern for pages: map each request into a state, turn failures into { error: true }.
  // The four sources load in parallel and degrade independently.
  private readonly api = inject(ApiService);
  protected readonly field = inject(FieldService);

  /**
   * Field-scoped stats: loaded once the tracks have validated the field, reloaded when it changes.
   * XP, rank and streak stay global.
   */
  private readonly progressState = signal<Loaded<ProgressDto> | undefined>(undefined);
  private progressTrack: string | null = null;
  private requestSeq = 0;
  private readonly sessionsState = this.load(this.api.getSessions());
  /** Problems are global but only matter with the code judge: fetched once a field that has it is known. */
  private readonly problemsState = signal<Loaded<ProblemSummary[]> | undefined>(undefined);
  private problemsRequested = false;
  private readonly lessonsState = this.load(this.api.getLessons());

  protected readonly greeting = greetingFor(new Date().getHours());
  /**
   * Code-judge UI (problems tile, panel, next problem). False until the tracks load, so the first
   * paint is the neutral layout: a field with the judge only gains elements, one without never
   * flashes them.
   */
  protected readonly hasCodeJudge = computed(() => {
    this.field.current(); // re-evaluate when the field changes
    return this.field.ready() && this.field.has(CODE_JUDGE);
  });

  /** Tiles in the KPI row: the problems tile only shows with the code judge. */
  protected readonly tileSlots = computed(() => (this.hasCodeJudge() ? [0, 1, 2, 3] : [0, 1, 2]));

  constructor() {
    effect(() => {
      const track = this.field.trackId();
      const tracksFailed = this.field.failed();
      untracked(() => {
        if (track === null) {
          if (tracksFailed) this.progressState.set({ data: undefined, error: true });
        } else {
          if (track !== this.progressTrack) this.loadProgress(track);
          if (this.hasCodeJudge()) this.loadProblems();
        }
      });
    });
  }

  private loadProblems(): void {
    if (this.problemsRequested) return;
    this.problemsRequested = true;
    this.api.getProblems().subscribe({
      next: data => this.problemsState.set({ data, error: false }),
      error: () => this.problemsState.set({ data: undefined, error: true }),
    });
  }

  private loadProgress(track: string): void {
    const seq = ++this.requestSeq;
    this.progressTrack = track;
    this.progressState.set(undefined);
    this.api.getProgress(track).subscribe({
      next: data => {
        if (seq === this.requestSeq) this.progressState.set({ data, error: false });
      },
      error: () => {
        if (seq === this.requestSeq) this.progressState.set({ data: undefined, error: true });
      },
    });
  }

  private readonly progress = computed(() => this.progressState()?.data);
  protected readonly progressLoading = computed(() => this.progressState() === undefined);
  protected readonly failed = computed(() => this.progressState()?.error === true);
  protected readonly streak = computed(() => this.progress()?.streakDays ?? 0);

  // ---- KPI tiles ----
  private readonly allSections = computed(() => this.progress()?.sections ?? []);
  protected readonly technicalSections = computed(() => this.allSections().filter(s => s.id !== SOFT));
  protected readonly softHasCards = computed(() => this.allSections().some(s => s.id === SOFT && s.stats.cards > 0));
  protected readonly dueToday = computed(() => this.allSections().reduce((n, s) => n + s.stats.dueToday, 0));
  protected readonly mastered = computed(() => this.technicalSections().reduce((n, s) => n + s.stats.mastered, 0));
  protected readonly technicalCards = computed(() => this.technicalSections().reduce((n, s) => n + s.stats.cards, 0));
  protected readonly problemSections = computed(() =>
    (this.progress()?.problems ?? []).map(p => ({
      ...p,
      name: PROBLEM_SECTIONS[p.section]?.name ?? p.section,
      icon: PROBLEM_SECTIONS[p.section]?.icon ?? 'code-xml',
      percent: p.total === 0 ? 0 : (100 * p.solved) / p.total,
    })),
  );
  protected readonly problemsSolved = computed(() => this.problemSections().reduce((n, p) => n + p.solved, 0));
  protected readonly problemsTotal = computed(() => this.problemSections().reduce((n, p) => n + p.total, 0));
  protected readonly lessons = computed(() => this.progress()?.lessons ?? { completed: 0, total: 0 });

  // ---- Up next ----
  protected readonly upNextLoading = computed(
    () =>
      this.progressLoading() ||
      (this.hasCodeJudge() && this.problemsState() === undefined) ||
      this.lessonsState() === undefined,
  );
  /** First unsolved problem, algorithms before the other sections, API order otherwise. */
  protected readonly nextProblem = computed(() => {
    if (!this.hasCodeJudge()) return undefined;
    const unsolved = (this.problemsState()?.data ?? []).filter(p => !p.solved);
    return unsolved.find(p => p.section === 'algorithms') ?? unsolved[0];
  });
  protected readonly nextLesson = computed(() =>
    [...(this.lessonsState()?.data ?? [])].sort((a, b) => a.order - b.order).find(l => !l.completed),
  );
  protected readonly anyLessonCompleted = computed(() => (this.lessonsState()?.data ?? []).some(l => l.completed));
  private readonly hasNextRows = computed(() => this.dueToday() > 0 || !!this.nextProblem() || !!this.nextLesson());
  /** A source behind Up next failed, so an empty panel would not mean "nothing to do". */
  private readonly upNextIncomplete = computed(
    () =>
      this.failed() ||
      (this.hasCodeJudge() && this.problemsState()?.error === true) ||
      this.lessonsState()?.error === true,
  );
  /** Only claim "all caught up" when every source loaded and none has anything to do. */
  protected readonly nothingToDo = computed(() => !this.hasNextRows() && !this.upNextIncomplete());
  protected readonly suggestionsUnavailable = computed(() => !this.hasNextRows() && this.upNextIncomplete());

  // ---- Recent interviews ----
  protected readonly sessionsLoading = computed(() => this.sessionsState() === undefined);
  protected readonly sessionsFailed = computed(() => this.sessionsState()?.error === true);
  protected readonly recentSessions = computed(() =>
    [...(this.sessionsState()?.data ?? [])].sort((a, b) => b.startedUtc.localeCompare(a.startedUtc)).slice(0, 5),
  );

  protected scoreTone(score: number | null): BadgeTone {
    if (score === null) return 'default';
    if (score >= 3) return 'good';
    if (score >= 2) return 'accent';
    return 'warn';
  }

  protected answeredPercent(s: SessionSummaryDto): number {
    return s.questionCount === 0 ? 0 : (100 * s.answeredCount) / s.questionCount;
  }

  private load<T>(source: Observable<T>) {
    return toSignal<Loaded<T>>(
      source.pipe(
        map(data => ({ data, error: false })),
        catchError(() => of({ data: undefined, error: true })),
      ),
    );
  }
}
