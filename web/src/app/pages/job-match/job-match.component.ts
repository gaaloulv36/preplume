import { Component, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { CARD_LEVELS, CardLevel, CreateSessionRequest, JobMatch } from '../../core/api.models';
import { FieldService } from '../../core/field.service';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { LEVEL_LABELS } from '../../shared/ui/level-badge.component';
import { FieldRetryComponent } from '../../shared/ui/field-retry.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';

function clamp(value: string, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || value.trim() === '') return fallback;
  return Math.min(max, Math.max(min, n));
}

@Component({
  selector: 'app-job-match',
  imports: [PageHeaderComponent, EmptyStateComponent, ProgressBarComponent, FieldRetryComponent],
  template: `
    <app-page-header title="Job Match" subtitle="Paste a job description to see how your CV covers it, then start a tailored mock interview." />
    <textarea
      rows="12"
      placeholder="Paste a job description…"
      [value]="text()"
      (input)="text.set($any($event.target).value)"
    ></textarea>
    <div class="actions">
      <button class="btn analyze" [disabled]="!text().trim() || analyzing()" (click)="analyze()">
        @if (analyzing()) { Analyzing… } @else { Analyze }
      </button>
    </div>
    @if (analyzeError()) {
      <p class="error" role="alert">Could not analyze the job description. Please try again.</p>
      <app-field-retry (retried)="analyze(analyzedText)" />
    }
    @if (result(); as r) {
      @if (!r.strengths.length && !r.gaps.length) {
        <app-empty-state icon="inbox" title="No known skills found" message="No known skills found in this text. Try pasting a longer job description." />
      } @else {
        <div class="coverage-card card">
          <p class="coverage">Coverage: <strong>{{ r.coveragePercent }}%</strong></p>
          <app-progress-bar label="Job coverage" [percent]="r.coveragePercent" [tone]="r.coveragePercent >= 70 ? 'good' : 'accent'" />
        </div>
        @if (r.strengths.length) {
          <h2>Strengths</h2>
          <div class="chips">
            @for (t of r.strengths; track t.topicId) {
              <span [class]="'chip strength w' + t.profileWeight">{{ t.name }}</span>
            }
          </div>
        }
        @if (r.gaps.length) {
          <h2>Gaps</h2>
          <div class="chips">
            @for (t of r.gaps; track t.topicId) {
              <span class="chip gap">{{ t.name }}</span>
            }
          </div>
        }
        @if (r.studyTopicIds.length) {
          <h2>Study list</h2>
          <ol class="study">
            @for (id of r.studyTopicIds; track id) { <li>{{ topicName(id) }}</li> }
          </ol>
        }
      }
      <div class="start-box card">
        <label>Questions <input class="count" type="number" min="1" max="30" [value]="questionCount()" (change)="questionCount.set(toInt($any($event.target).value, 1, 30, 10)); $any($event.target).value = questionCount()" /></label>
        <label>Minutes <input class="minutes" type="number" min="5" max="120" [value]="minutes()" (change)="minutes.set(toInt($any($event.target).value, 5, 120, 45)); $any($event.target).value = minutes()" /></label>
        <label>Interview level
          <select class="level" (change)="setLevel($any($event.target).value)">
            <option value="" [selected]="level() === ''">Mixed</option>
            @for (l of levels; track l) {
              <option [value]="l" [selected]="level() === l">{{ levelLabels[l] }}</option>
            }
          </select>
        </label>
        <button class="btn start" [disabled]="starting()" (click)="start()">Start mock interview</button>
      </div>
      @if (startError()) { <p class="error" role="alert">{{ startError() }}</p> }
    }
  `,
  styles: `
    textarea { width: 100%; box-sizing: border-box; }
    .actions { margin: var(--space-3) 0 var(--space-5); }
    .coverage-card { display: flex; flex-direction: column; gap: var(--space-2); margin-bottom: var(--space-4); }
    .coverage { margin: 0; }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .chip { padding: 2px var(--space-3); border-radius: 999px; border: 1px solid var(--border); font-size: var(--text-sm); }
    .chip.strength { border-color: color-mix(in srgb, var(--good) 35%, var(--border)); }
    .chip.strength.w0 { background: color-mix(in srgb, var(--good) 8%, transparent); }
    .chip.strength.w1 { background: color-mix(in srgb, var(--good) 18%, transparent); }
    .chip.strength.w2 { background: color-mix(in srgb, var(--good) 32%, transparent); }
    .chip.strength.w3 { background: var(--good); color: var(--bg); font-weight: 600; }
    .chip.gap { background: transparent; border-color: var(--warn); color: var(--warn); }
    .start-box { display: flex; gap: var(--space-4); align-items: center; flex-wrap: wrap; margin-top: var(--space-6); }
    .start-box select { max-width: 100%; }
    .start-box label { display: flex; gap: var(--space-2); align-items: center; color: var(--text-muted); font-size: var(--text-sm); }
    input[type=number] { width: 4.5rem; }
    .error { color: var(--warn); }
  `,
})
export class JobMatchComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly field = inject(FieldService);

  protected readonly text = signal('');
  protected readonly questionCount = signal(10);
  protected readonly minutes = signal(45);
  /** '' is Mixed: no level is sent and the session draws from every level. */
  protected readonly level = signal<CardLevel | ''>('');
  protected readonly levels = CARD_LEVELS;
  protected readonly levelLabels = LEVEL_LABELS;
  protected readonly result = signal<JobMatch | null>(null);
  protected readonly analyzing = signal(false);
  protected readonly analyzeError = signal(false);
  protected readonly starting = signal(false);
  protected readonly startError = signal('');

  private requestSeq = 0;
  /** The field of the shown result; a field switch re-runs the match within the new field. */
  private matchedTrack: string | null = null;
  /** The text behind the shown result: a field switch re-scores it, not later edits. */
  protected analyzedText = '';

  constructor() {
    effect(() => {
      const track = this.field.trackId();
      const tracksFailed = this.field.failed();
      untracked(() => {
        if (track === null) {
          // An analysis asked for before the tracks loaded cannot run if they never arrive.
          if (tracksFailed && this.analyzing()) {
            this.analyzing.set(false);
            this.analyzeError.set(true);
          }
        } else if (track !== this.matchedTrack && (this.result() || this.analyzing())) {
          this.analyze(this.analyzedText);
        }
      });
    });
  }

  protected toInt = clamp;

  protected topicName(id: string): string {
    const r = this.result();
    return [...(r?.strengths ?? []), ...(r?.gaps ?? [])].find(t => t.topicId === id)?.name ?? id;
  }

  protected setLevel(value: string): void {
    this.level.set(CARD_LEVELS.find(l => l === value) ?? '');
  }

  protected analyze(source = this.text()): void {
    const text = source.trim();
    if (!text) return;
    this.analyzedText = text;
    const seq = ++this.requestSeq;
    this.analyzing.set(true);
    this.analyzeError.set(false);
    this.startError.set('');
    const track = (this.matchedTrack = this.field.trackId());
    // Until the tracks load the field is unknown: wait, and the field effect runs this analysis then.
    if (track === null) {
      if (this.field.failed()) {
        this.analyzing.set(false);
        this.analyzeError.set(true);
      }
      return;
    }
    this.api.match(text, track).subscribe({
      next: r => {
        if (seq !== this.requestSeq) return;
        this.result.set(r);
        this.analyzing.set(false);
      },
      error: () => {
        if (seq !== this.requestSeq) return;
        this.analyzeError.set(true);
        this.analyzing.set(false);
      },
    });
  }

  protected start(): void {
    const track = this.field.trackId();
    if (this.starting() || track === null) return;
    this.starting.set(true);
    this.startError.set('');
    const level = this.level();
    const request: CreateSessionRequest = {
      jobDescription: this.text().trim(),
      questionCount: this.questionCount(),
      minutes: this.minutes(),
    };
    if (level) request.level = level;
    this.api.createSession(request, track)
      .subscribe({
        next: s => {
          this.starting.set(false);
          const asked = this.questionCount();
          const queryParams: Record<string, string | number> = {};
          if (level && s.levelFilled) queryParams['filled'] = level;
          // Nothing else could fill the level session: let the interview page say it is short.
          if (level && s.questions.length < asked) queryParams['asked'] = asked;
          if (Object.keys(queryParams).length) void this.router.navigate(['/interview', s.id], { queryParams });
          else void this.router.navigate(['/interview', s.id]);
        },
        error: err => {
          this.starting.set(false);
          const detail = err?.error?.error ?? err?.error?.detail ?? err?.error?.title;
          this.startError.set(
            typeof detail === 'string' && detail
              ? `Could not start the interview: ${detail}`
              : 'Could not start the interview. There may be no cards for these topics.',
          );
        },
      });
  }
}
