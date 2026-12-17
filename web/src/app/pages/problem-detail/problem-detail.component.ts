import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { RewardsService } from '../../core/rewards.service';
import { Difficulty, ProblemDetail, RunResult, RunStatus } from '../../core/api.models';
import { DEMO_MODE } from '../../demo/demo-mode';
import { CodeEditorComponent } from '../../shared/code-editor.component';
import { MarkdownPipe } from '../../shared/markdown.pipe';
import { BadgeComponent, BadgeTone } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

const DRAFT_DEBOUNCE_MS = 500;

function readDraft(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Drops a leading `# H1` from the markdown when it only repeats the problem title (the page header shows it). */
export function stripLeadingTitle(markdown: string, title: string): string {
  const m = /^\s*#[ \t]+(.*?)[ \t]*(?:\r?\n|$)/.exec(markdown);
  if (!m || m[1].trim().toLowerCase() !== title.trim().toLowerCase()) return markdown;
  return markdown.slice(m[0].length).replace(/^(?:[ \t]*\r?\n)+/, '');
}

@Component({
  selector: 'app-problem-detail',
  imports: [
    RouterLink, MarkdownPipe, CodeEditorComponent, PageHeaderComponent, BadgeComponent,
    EmptyStateComponent, SkeletonComponent, IconComponent,
  ],
  template: `
    @if (loading()) {
      <app-skeleton [lines]="8" />
    } @else if (loadFailed() || !problem()) {
      <app-empty-state icon="triangle-alert" title="Could not load this problem" message="Check that the backend is running on :5080.">
        <a class="btn btn-secondary" routerLink="/problems">Back to problems</a>
      </app-empty-state>
    } @else {
      @let p = problem()!;
      <a class="back" [routerLink]="['/problems']" [queryParams]="{ section: p.section }">&larr; Problems</a>
      <app-page-header [title]="p.title">
        <app-badge [tone]="difficultyTone(p.difficulty)">{{ p.difficulty }}</app-badge>
        <app-badge>{{ p.pattern }}</app-badge>
        @if (p.solved) { <app-badge tone="good"><app-icon name="circle-check" [size]="12" /> ✓ solved</app-badge> }
      </app-page-header>
      <div class="layout">
        <section class="left">
          <div class="desc prose" [innerHTML]="description() | markdown"></div>
          @if (p.visibleTests.length) {
            <div class="examples">
              <h2>Examples</h2>
              @for (t of p.visibleTests; track t.name) {
                <pre>Input: {{ stringify(t.args) }}
Expected: {{ stringify(t.expected) }}</pre>
              }
            </div>
          }
        </section>
        <section class="right">
          <app-code-editor [value]="code()" (valueChange)="onEdit($event)" />
          <div class="actions">
            <button class="btn submit" [disabled]="submitting()" (click)="submit()">
              @if (submitting()) { <span class="spinner"></span> Running… } @else { Submit }
            </button>
            <button class="btn btn-secondary reset" (click)="reset()">Reset to starter</button>
          </div>
          @if (submitError()) { <p class="error" role="alert">Submit failed. Please try again.</p> }
          @if (result(); as r) {
            @if (demo && r.status === 'Crashed') {
              <div class="results card demo-notice" role="status">
                <app-icon name="info" [size]="16" />
                <p>{{ r.stdout }}</p>
              </div>
            } @else {
            <div class="results card">
              <app-badge [tone]="statusTone(r.status)">{{ r.status }}</app-badge>
              @if (r.diagnostics.length) {
                <ul class="diagnostics">
                  @for (d of r.diagnostics; track $index) { <li>{{ d.line }}:{{ d.column }} {{ d.message }}</li> }
                </ul>
              }
              @if (r.tests.length) {
                <ul class="tests">
                  @for (t of r.tests; track $index) {
                    <li class="test" [class.hidden]="t.hidden" [class.pass]="t.passed" [class.fail]="!t.passed">
                      <span class="mark">{{ t.passed ? '✓' : '✗' }}</span>
                      @if (t.hidden) {
                        <span>hidden</span>
                      } @else {
                        <span>{{ t.name }}</span>
                        @if (t.error) { <div class="detail">Error: {{ t.error }}</div> }
                        <div class="detail">Actual: {{ t.actualJson }}</div>
                        <div class="detail">Expected: {{ t.expectedJson }}</div>
                      }
                    </li>
                  }
                </ul>
              }
              @if (r.stdout) { <pre class="stdout">{{ r.stdout }}</pre> }
              @if (solution() === null && !demo) {
                <button class="btn btn-secondary btn-sm reveal" (click)="reveal()">Reveal solution</button>
              }
            </div>
            }
          }
          @if (solution() !== null) {
            <div class="solution">
              <h2>Solution</h2>
              <app-code-editor [value]="solution()!" [readOnly]="true" />
            </div>
          }
          @if (solutionError()) { <p class="error" role="alert">Could not load the solution.</p> }
        </section>
      </div>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-6); align-items: start; }
    @media (max-width: 900px) { .layout { grid-template-columns: minmax(0, 1fr); } }
    .error { color: var(--warn); }
    .back { display: inline-block; margin-bottom: var(--space-3); font-size: var(--text-sm); }
    .desc { font-size: var(--text-base); }
    .examples h2 { margin-top: var(--space-6); font-size: var(--text-lg); }
    pre { margin: 0 0 var(--space-3); font-size: var(--text-sm); }
    .actions { display: flex; gap: var(--space-3); margin: var(--space-3) 0; align-items: center; }
    .spinner { display: inline-block; width: 0.9em; height: 0.9em; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin 0.8s linear infinite; vertical-align: -0.1em; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .results { display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3); padding: var(--space-4); }
    .demo-notice { flex-direction: row; align-items: center; color: var(--text-muted); }
    .demo-notice p { margin: 0; }
    .results pre { align-self: stretch; }
    ul { list-style: none; padding: 0; margin: 0; }
    .test { padding: var(--space-1) 0; }
    .test.pass .mark { color: var(--good); }
    .test.fail .mark { color: var(--bad); }
    .detail { margin-left: var(--space-5); font-family: var(--font-mono); font-size: var(--text-sm); color: var(--text-muted); }
    .diagnostics { font-family: var(--font-mono); font-size: var(--text-sm); color: var(--bad); }
    .solution h2 { font-size: var(--text-lg); margin-top: var(--space-5); }
  `,
})
export class ProblemDetailComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  protected readonly demo = inject(DEMO_MODE);
  private readonly auth = inject(AuthService);
  private readonly rewards = inject(RewardsService);

  protected readonly problem = signal<ProblemDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly code = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal(false);
  protected readonly result = signal<RunResult | null>(null);
  protected readonly solution = signal<string | null>(null);
  protected readonly solutionError = signal(false);
  protected readonly description = computed(() => {
    const p = this.problem();
    return p ? stripLeadingTitle(p.descriptionMarkdown, p.title) : '';
  });

  private requestSeq = 0;
  private draftTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => this.load(params.get('id') ?? ''));
  }

  ngOnDestroy(): void {
    this.flushDraft();
  }

  protected stringify(v: unknown): string {
    return JSON.stringify(v);
  }

  protected difficultyTone(d: Difficulty): BadgeTone {
    return d === 'Easy' ? 'good' : d === 'Medium' ? 'warn' : 'bad';
  }

  protected statusTone(status: RunStatus): BadgeTone {
    switch (status) {
      case 'Passed':
        return 'good';
      case 'TimeLimitExceeded':
      case 'Crashed':
        return 'warn';
      default:
        return 'bad';
    }
  }

  protected onEdit(value: string): void {
    this.code.set(value);
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(() => this.flushDraft(), DRAFT_DEBOUNCE_MS);
  }

  protected reset(): void {
    const p = this.problem();
    if (!p || !confirm('Reset to the starter code? Your draft will be discarded.')) return;
    clearTimeout(this.draftTimer);
    this.draftTimer = undefined;
    try {
      localStorage.removeItem(this.draftKey(p.id));
    } catch {
      /* storage unavailable */
    }
    this.code.set(p.starterCode);
  }

  protected submit(): void {
    const p = this.problem();
    if (!p || this.submitting()) return;
    this.flushDraft();
    this.submitting.set(true);
    this.submitError.set(false);
    const seq = this.requestSeq;
    this.api.submit(p.id, this.code()).subscribe({
      next: r => {
        this.submitting.set(false);
        this.rewards.handle(r?.reward); // XP counts even if the user moved on to another problem
        if (seq === this.requestSeq) this.result.set(r);
      },
      error: () => {
        this.submitting.set(false);
        if (seq === this.requestSeq) this.submitError.set(true);
      },
    });
  }

  protected reveal(): void {
    const p = this.problem();
    if (!p || !confirm('Reveal the reference solution?')) return;
    this.solutionError.set(false);
    const seq = this.requestSeq;
    this.api.getSolution(p.id).subscribe({
      next: s => {
        if (seq === this.requestSeq) this.solution.set(s.code);
      },
      error: () => {
        if (seq === this.requestSeq) this.solutionError.set(true);
      },
    });
  }

  /** Drafts stay in the browser, so they carry the user: two people may share it. */
  private draftKey(problemId: string): string {
    const user = this.auth.user();
    return user ? `draft:${user.id}:${problemId}` : `draft:${problemId}`;
  }

  private flushDraft(): void {
    if (this.draftTimer === undefined) return;
    clearTimeout(this.draftTimer);
    this.draftTimer = undefined;
    const p = this.problem();
    if (!p) return;
    try {
      localStorage.setItem(this.draftKey(p.id), this.code());
    } catch {
      /* storage unavailable */
    }
  }

  private load(id: string): void {
    this.flushDraft();
    const seq = ++this.requestSeq;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.result.set(null);
    this.solution.set(null);
    this.submitError.set(false);
    this.solutionError.set(false);
    this.problem.set(null);
    this.api.getProblem(id).subscribe({
      next: p => {
        if (seq !== this.requestSeq) return;
        this.problem.set(p);
        this.code.set(readDraft(this.draftKey(p.id)) ?? p.lastSubmissionCode ?? p.starterCode);
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.requestSeq) return;
        this.loading.set(false);
        this.loadFailed.set(true);
      },
    });
  }
}
