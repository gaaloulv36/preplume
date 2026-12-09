import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, defer, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { RewardsService } from '../../core/rewards.service';
import { CARD_LEVELS, CardLevel, SessionAnswerDto, SessionDetailDto, SessionQuestionDto } from '../../core/api.models';
import { MarkdownPipe } from '../../shared/markdown.pipe';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { LEVEL_LABELS } from '../../shared/ui/level-badge.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SayThisComponent } from '../../shared/ui/say-this.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

const SCORES = [0, 1, 2, 3, 4];

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

@Component({
  selector: 'app-interview',
  imports: [
    RouterLink, MarkdownPipe, PageHeaderComponent, BadgeComponent, EmptyStateComponent, SkeletonComponent,
    ProgressBarComponent, SayThisComponent, IconComponent,
  ],
  template: `
    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (loadFailed() || !session()) {
      <app-empty-state icon="triangle-alert" title="Could not load this interview" message="It may have been removed, or the backend is not running.">
        <a class="btn btn-secondary" routerLink="/job-match">Back to job match</a>
      </app-empty-state>
    } @else {
      <app-page-header title="Mock Interview">
        <div class="countdown" [class.late]="late()">{{ countdownText() }}</div>
      </app-page-header>
      @if (filledLevel(); as lv) {
        <p class="level-note" role="status">
          <app-icon name="info" [size]="16" />
          <span>Not enough {{ levelLabels[lv] }} questions for these topics, so some come from the nearest levels.</span>
        </p>
      }
      @if (askedCount(); as asked) {
        @if (questions().length < asked) {
          <p class="level-note short-note" role="status">
            <app-icon name="info" [size]="16" />
            <span>Only {{ questions().length }} {{ questions().length === 1 ? 'question was' : 'questions were' }} available for these topics, fewer than the {{ asked }} you asked for.</span>
          </p>
        }
      }
      @if (current(); as q) {
        <p class="meta">Question {{ position() }} / {{ questions().length }}</p>
        <app-progress-bar label="Interview progress" [percent]="(100 * (position() - 1)) / questions().length" />
        <div class="question">{{ q.question }}</div>
        <textarea
          rows="8"
          placeholder="Write your answer…"
          [disabled]="submitted()"
          [value]="draft()"
          (input)="draft.set($any($event.target).value)"
        ></textarea>
        <div class="scores">
          <span>Self-score:</span>
          @for (s of scores; track s) {
            <button class="btn btn-secondary btn-sm score" [class.active]="score() === s" [disabled]="submitted()" (click)="score.set(s)">{{ s }}</button>
          }
        </div>
        @if (!submitted()) {
          <button class="btn submit" [disabled]="score() === null || submitting()" (click)="submit()">Submit</button>
        }
        @if (submitError()) { <p class="error" role="alert">Could not submit your answer. Please try again.</p> }
        @if (submitted()) {
          <div class="model-answer card">
            <h2>Model answer</h2>
            @if (revealed(); as r) {
              @if (r.shortAnswer) {
                <app-say-this [text]="r.shortAnswer" />
                <p class="full-label">Full answer</p>
              }
              @if (r.answerMarkdown) {
                <div class="prose" [innerHTML]="r.answerMarkdown | markdown"></div>
              }
            } @else {
              <p class="muted">No model answer for this card.</p>
            }
          </div>
          <button class="btn next" (click)="next()">Next</button>
        }
      } @else {
        <div class="summary card">
          <h2>Summary</h2>
          <p class="avg">Average score: <strong>{{ average() }}</strong> / 4</p>
          <ul>
            @for (t of topicScores(); track t.topicId) {
              <li>
                <a class="topic" routerLink="/questions/study" [queryParams]="{ topic: t.topicId, mode: 'due' }">{{ topicName(t.topicId) }}</a>
                — {{ t.avg }} ({{ t.count }} answered)
              </li>
            }
          </ul>
          <a class="btn" routerLink="/job-match">Start another</a>
        </div>
      }
      @if (done().length) {
        <details class="done">
          <summary>Answered <app-badge>{{ done().length }}</app-badge></summary>
          @for (a of done(); track a.cardId) {
            <div class="done-item">
              <strong>{{ questionText(a.cardId) }}</strong>
              <div class="muted">Score {{ a.selfScore }}{{ a.late ? ' (late)' : '' }}</div>
              <div>{{ a.answerText }}</div>
            </div>
          }
        </details>
      }
    }
  `,
  styles: `
    .countdown {
      font-variant-numeric: tabular-nums; font-size: var(--text-xl); font-weight: 700;
      padding: var(--space-1) var(--space-4); border-radius: var(--radius-md);
      background: var(--surface-2); border: 1px solid var(--border);
    }
    .countdown.late { color: var(--bad); border-color: color-mix(in srgb, var(--bad) 40%, var(--border)); }
    .level-note {
      display: flex; align-items: flex-start; gap: var(--space-2); margin: calc(-1 * var(--space-3)) 0 var(--space-4);
      color: var(--text-muted); font-size: var(--text-sm);
      app-icon { flex: none; margin-top: 2px; color: var(--warn); }
    }
    .meta { color: var(--text-muted); font-size: var(--text-sm); margin-bottom: var(--space-2); }
    .error { color: var(--warn); }
    .question { font-size: var(--text-xl); font-weight: 600; margin: var(--space-5) 0 var(--space-3); line-height: 1.35; }
    textarea { width: 100%; box-sizing: border-box; }
    .scores { display: flex; gap: var(--space-2); align-items: center; margin: var(--space-3) 0; color: var(--text-muted); }
    .score { min-width: 38px; &.active { font-weight: 700; color: var(--accent-contrast); background: var(--accent); border-color: var(--accent); } }
    .model-answer { margin: var(--space-4) 0; }
    .model-answer h2 { margin-top: 0; font-size: var(--text-lg); }
    .full-label {
      margin: var(--space-5) 0 var(--space-2); color: var(--text-muted);
      font-size: var(--text-xs); font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
    }
    .summary h2 { margin-top: 0; }
    .summary ul { padding-left: var(--space-5); }
    .done { margin-top: var(--space-6); }
    .done summary { cursor: pointer; font-weight: 600; }
    .done-item { margin: var(--space-3) 0; padding: var(--space-3) var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface); }
  `,
})
export class InterviewComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly rewards = inject(RewardsService);

  protected readonly scores = SCORES;
  protected readonly levelLabels = LEVEL_LABELS;
  /** Set (from ?filled=) when the setup page asked for a level and adjacent levels filled the session. */
  protected readonly filledLevel = signal<CardLevel | null>(null);
  /** Set (from ?asked=) to the question count requested for a level session that came out shorter. */
  protected readonly askedCount = signal<number | null>(null);
  protected readonly session = signal<SessionDetailDto | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private readonly answers = signal<SessionAnswerDto[]>([]);
  protected readonly draft = signal('');
  protected readonly score = signal<number | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal(false);
  /** Model answer of the question just submitted; shown until "Next". */
  protected readonly revealed = signal<{ shortAnswer: string; answerMarkdown: string } | null>(null);
  private readonly justAnsweredId = signal<string | null>(null);
  private readonly now = signal(Date.now());

  protected readonly questions = computed<SessionQuestionDto[]>(() => this.session()?.questions ?? []);
  protected readonly submitted = computed(() => this.justAnsweredId() !== null);
  protected readonly current = computed<SessionQuestionDto | undefined>(() => {
    const qs = this.questions();
    const hold = this.justAnsweredId();
    if (hold) return qs.find(q => q.cardId === hold);
    const answered = new Set(this.answers().map(a => a.cardId));
    return qs.find(q => !answered.has(q.cardId));
  });
  protected readonly position = computed(() => {
    const cur = this.current();
    return cur ? this.questions().indexOf(cur) + 1 : this.questions().length;
  });
  protected readonly done = computed(() => {
    const hold = this.justAnsweredId();
    return this.answers().filter(a => a.cardId !== hold);
  });

  private readonly remainingMs = computed(() => {
    const s = this.session();
    return s ? new Date(s.endsUtc).getTime() - this.now() : 0;
  });
  protected readonly late = computed(() => !!this.session() && this.remainingMs() <= 0);
  protected readonly countdownText = computed(() => {
    const ms = this.remainingMs();
    if (ms <= 0) return 'Over time';
    const total = Math.ceil(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  });

  protected readonly average = computed(() => {
    const a = this.answers();
    return a.length ? (a.reduce((sum, x) => sum + x.selfScore, 0) / a.length).toFixed(1) : '-';
  });
  protected readonly topicScores = computed(() => {
    const byCard = new Map(this.questions().map(q => [q.cardId, q.topicId]));
    const groups = new Map<string, number[]>();
    for (const a of this.answers()) {
      const topic = a.topicId ?? byCard.get(a.cardId) ?? 'unknown';
      groups.set(topic, [...(groups.get(topic) ?? []), a.selfScore]);
    }
    return [...groups].map(([topicId, xs]) => ({
      topicId,
      count: xs.length,
      avg: (xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(1),
    }));
  });

  private readonly topicNames = signal<Record<string, string>>({});
  private requestSeq = 0;

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    defer(() => this.api.getProgress())
      .pipe(catchError(() => of(null)), takeUntilDestroyed())
      .subscribe(p => {
        if (p) this.topicNames.set(Object.fromEntries(p.topics.map(t => [t.topicId, t.name])));
      });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(p => this.load(p.get('id') ?? ''));
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe(q => {
        this.filledLevel.set(CARD_LEVELS.find(l => l === q.get('filled')) ?? null);
        const asked = Number(q.get('asked'));
        this.askedCount.set(Number.isInteger(asked) && asked > 0 ? asked : null);
      });
  }

  protected topicName(id: string): string {
    return this.topicNames()[id] ?? id;
  }

  protected questionText(cardId: string): string {
    return this.questions().find(q => q.cardId === cardId)?.question ?? cardId;
  }

  protected submit(): void {
    const q = this.current();
    const score = this.score();
    const s = this.session();
    if (!q || score === null || !s || this.submitting() || this.submitted()) return;
    const seq = this.requestSeq;
    const text = this.draft();
    this.submitting.set(true);
    this.submitError.set(false);
    this.api.answer(s.id, q.cardId, text, score).subscribe({
      next: r => {
        this.submitting.set(false);
        this.rewards.handle(r?.reward);
        if (seq !== this.requestSeq) return;
        this.answers.update(a => [
          ...a,
          {
            cardId: q.cardId,
            answerText: text,
            selfScore: score,
            late: this.late(),
            answeredUtc: new Date().toISOString(),
            topicId: q.topicId,
          },
        ]);
        this.justAnsweredId.set(q.cardId);
        this.revealed.set(
          r.shortAnswer || r.answerMarkdown ? { shortAnswer: r.shortAnswer ?? '', answerMarkdown: r.answerMarkdown ?? '' } : null,
        );
      },
      error: () => {
        this.submitting.set(false);
        if (seq === this.requestSeq) this.submitError.set(true);
      },
    });
  }

  protected next(): void {
    this.revealed.set(null);
    this.justAnsweredId.set(null);
    this.draft.set('');
    this.score.set(null);
  }

  private load(id: string): void {
    const seq = ++this.requestSeq;
    this.loading.set(true);
    this.loadFailed.set(false);
    defer(() => this.api.getSession(id)).subscribe({
      next: s => {
        if (seq !== this.requestSeq) return;
        this.session.set(s);
        this.answers.set(s.answers);
        this.next();
        this.now.set(Date.now());
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.requestSeq) return;
        this.session.set(null);
        this.loadFailed.set(true);
        this.loading.set(false);
      },
    });
  }
}
