import { Component, OnDestroy, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ProblemDetail, RunResult, RunStatus } from '../../core/api.models';
import { CodeEditorComponent } from '../../shared/code-editor.component';
import { MarkdownPipe } from '../../shared/markdown.pipe';

const DRAFT_DEBOUNCE_MS = 500;

function readDraft(id: string): string | null {
  try {
    return localStorage.getItem(`draft:${id}`);
  } catch {
    return null;
  }
}

@Component({
  selector: 'app-problem-detail',
  imports: [RouterLink, MarkdownPipe, CodeEditorComponent],
  template: `
    @if (loading()) {
      <p class="muted">Loading…</p>
    } @else if (loadFailed() || !problem()) {
      <p class="error">Could not load this problem.</p>
      <a routerLink="/problems">Back to problems</a>
    } @else {
      @let p = problem()!;
      <div class="layout">
        <section class="left">
          <a class="back" [routerLink]="['/problems']" [queryParams]="{ section: p.section }">&larr; Problems</a>
          <h1>{{ p.title }}</h1>
          <div class="meta">{{ p.difficulty }} &middot; {{ p.pattern }}@if (p.solved) { &middot; <span class="ok">✓ solved</span> }</div>
          <div class="desc" [innerHTML]="p.descriptionMarkdown | markdown"></div>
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
            <button class="reset" (click)="reset()">Reset to starter</button>
          </div>
          @if (submitError()) { <p class="error">Submit failed. Please try again.</p> }
          @if (result(); as r) {
            <div class="results">
              <span class="badge" [class]="badgeClass(r.status)">{{ r.status }}</span>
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
              @if (solution() === null) {
                <button class="reveal" (click)="reveal()">Reveal solution</button>
              }
            </div>
          }
          @if (solution() !== null) {
            <div class="solution">
              <h2>Solution</h2>
              <app-code-editor [value]="solution()!" [readOnly]="true" />
            </div>
          }
          @if (solutionError()) { <p class="error">Could not load the solution.</p> }
        </section>
      </div>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.5rem; }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }
    .meta, .muted { color: var(--text-muted); }
    .ok { color: var(--good); }
    .error { color: var(--warn); }
    .back { font-size: 0.9rem; }
    pre { background: var(--surface); padding: 0.6rem; border-radius: 6px; overflow-x: auto; }
    .actions { display: flex; gap: 0.75rem; margin: 0.75rem 0; align-items: center; }
    .btn:disabled { opacity: 0.6; cursor: wait; }
    .spinner { display: inline-block; width: 0.9em; height: 0.9em; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin 0.8s linear infinite; vertical-align: -0.1em; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .badge { display: inline-block; padding: 0.15rem 0.7rem; border-radius: 999px; font-weight: 700; color: var(--bg); }
    .badge.green { background: var(--good); }
    .badge.red { background: var(--bad); }
    .badge.orange { background: var(--warn); }
    ul { list-style: none; padding: 0; margin: 0.75rem 0; }
    .test { padding: 0.25rem 0; }
    .test.pass .mark { color: var(--good); }
    .test.fail .mark { color: var(--bad); }
    .detail { margin-left: 1.5rem; font-family: ui-monospace, Consolas, monospace; font-size: 0.85rem; color: var(--text-muted); }
    .diagnostics { font-family: ui-monospace, Consolas, monospace; font-size: 0.85rem; color: var(--bad); }
  `,
})
export class ProblemDetailComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly problem = signal<ProblemDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly code = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal(false);
  protected readonly result = signal<RunResult | null>(null);
  protected readonly solution = signal<string | null>(null);
  protected readonly solutionError = signal(false);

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

  protected badgeClass(status: RunStatus): string {
    switch (status) {
      case 'Passed':
        return 'green';
      case 'TimeLimitExceeded':
      case 'Crashed':
        return 'orange';
      default:
        return 'red';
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
      localStorage.removeItem(`draft:${p.id}`);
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

  private flushDraft(): void {
    if (this.draftTimer === undefined) return;
    clearTimeout(this.draftTimer);
    this.draftTimer = undefined;
    const p = this.problem();
    if (!p) return;
    try {
      localStorage.setItem(`draft:${p.id}`, this.code());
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
        this.code.set(readDraft(p.id) ?? p.lastSubmissionCode ?? p.starterCode);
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
