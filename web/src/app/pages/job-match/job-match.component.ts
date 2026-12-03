import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { JobMatch } from '../../core/api.models';

function clamp(value: string, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || value.trim() === '') return fallback;
  return Math.min(max, Math.max(min, n));
}

@Component({
  selector: 'app-job-match',
  template: `
    <h1>Job Match</h1>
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
    @if (analyzeError()) { <p class="error">Could not analyze the job description. Please try again.</p> }
    @if (result(); as r) {
      @if (!r.strengths.length && !r.gaps.length) {
        <p class="muted">No known skills found in this text.</p>
      } @else {
        <p class="coverage">Coverage: <strong>{{ r.coveragePercent }}%</strong></p>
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
      <div class="start-box">
        <label>Questions <input class="count" type="number" min="1" max="30" [value]="questionCount()" (change)="questionCount.set(toInt($any($event.target).value, 1, 30, 10)); $any($event.target).value = questionCount()" /></label>
        <label>Minutes <input class="minutes" type="number" min="5" max="120" [value]="minutes()" (change)="minutes.set(toInt($any($event.target).value, 5, 120, 45)); $any($event.target).value = minutes()" /></label>
        <button class="btn start" [disabled]="starting()" (click)="start()">Start mock interview</button>
      </div>
      @if (startError()) { <p class="error">{{ startError() }}</p> }
    }
  `,
  styles: `
    textarea { width: 100%; box-sizing: border-box; background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 0.6rem; font: inherit; }
    .actions { margin: 0.75rem 0; }
    .btn:disabled { opacity: 0.6; }
    .chips { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .chip { padding: 0.2rem 0.7rem; border-radius: 999px; border: 1px solid var(--border); font-size: 0.9rem; }
    .chip.strength { border-color: color-mix(in srgb, var(--good) 35%, var(--border)); }
    .chip.strength.w0 { background: color-mix(in srgb, var(--good) 8%, transparent); }
    .chip.strength.w1 { background: color-mix(in srgb, var(--good) 18%, transparent); }
    .chip.strength.w2 { background: color-mix(in srgb, var(--good) 32%, transparent); }
    .chip.strength.w3 { background: var(--good); color: var(--bg); font-weight: 600; }
    .chip.gap { background: transparent; border-color: var(--warn); color: var(--warn); }
    .start-box { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; margin-top: 1.5rem; }
    input[type=number] { width: 4.5rem; }
    .muted { color: var(--text-muted); }
    .error { color: var(--warn); }
  `,
})
export class JobMatchComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected readonly text = signal('');
  protected readonly questionCount = signal(10);
  protected readonly minutes = signal(45);
  protected readonly result = signal<JobMatch | null>(null);
  protected readonly analyzing = signal(false);
  protected readonly analyzeError = signal(false);
  protected readonly starting = signal(false);
  protected readonly startError = signal('');

  private requestSeq = 0;

  protected toInt = clamp;

  protected topicName(id: string): string {
    const r = this.result();
    return [...(r?.strengths ?? []), ...(r?.gaps ?? [])].find(t => t.topicId === id)?.name ?? id;
  }

  protected analyze(): void {
    const text = this.text().trim();
    if (!text) return;
    const seq = ++this.requestSeq;
    this.analyzing.set(true);
    this.analyzeError.set(false);
    this.startError.set('');
    this.api.match(text).subscribe({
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
    if (this.starting()) return;
    this.starting.set(true);
    this.startError.set('');
    this.api
      .createSession({
        jobDescription: this.text().trim(),
        questionCount: this.questionCount(),
        minutes: this.minutes(),
      })
      .subscribe({
        next: s => {
          this.starting.set(false);
          void this.router.navigate(['/interview', s.id]);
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
