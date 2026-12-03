import { Component, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { IlMethod, IlResult } from '../../core/api.models';
import { CodeEditorComponent } from '../../shared/code-editor.component';

export const DEFAULT_SAMPLE = `public class Sample
{
    public int Sum(int[] values)
    {
        var total = 0;
        foreach (var v in values) total += v;
        return total;
    }

    public async Task<int> DelayedDoubleAsync(int x)
    {
        await Task.Delay(1);
        return x * 2;
    }

    public Func<int, int> MakeAdder(int n) => x => x + n;
}
`;

@Component({
  selector: 'app-il-explorer',
  imports: [CodeEditorComponent],
  template: `
    <h1>IL Explorer</h1>
    <app-code-editor [(value)]="code" />
    <div class="actions">
      <div class="toggle" role="group" aria-label="Configuration">
        <button class="debug" [class.active]="!optimize()" (click)="optimize.set(false)">Debug</button>
        <button class="release" [class.active]="optimize()" (click)="optimize.set(true)">Release</button>
      </div>
      <button class="btn show" [disabled]="running()" (click)="run()">
        @if (running()) { <span class="spinner"></span> Compiling… } @else { Show IL }
      </button>
    </div>
    @if (failed()) { <p class="error">Could not disassemble. Please try again.</p> }
    @if (result(); as r) {
      @if (r.diagnostics.length) {
        <ul class="diagnostics">
          @for (d of r.diagnostics; track $index) { <li>{{ d.line }}:{{ d.column }} {{ d.message }}</li> }
        </ul>
      }
      @for (g of groups(); track g.typeName) {
        <section class="type">
          <h2>{{ g.typeName }}</h2>
          @for (m of g.methods; track $index) {
            <h3>{{ m.methodName }}</h3>
            <pre class="il">{{ m.il }}</pre>
          }
        </section>
      }
      @if (!r.diagnostics.length && !r.methods.length) { <p class="muted">No methods found.</p> }
    }
  `,
  styles: `
    .actions { display: flex; gap: 1rem; align-items: center; margin: 0.75rem 0; }
    .toggle button { cursor: pointer; &.active { font-weight: 700; color: var(--accent); } }
    .btn:disabled { opacity: 0.6; cursor: wait; }
    .spinner { display: inline-block; width: 0.9em; height: 0.9em; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin 0.8s linear infinite; vertical-align: -0.1em; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .error { color: var(--warn); }
    .muted { color: var(--text-muted); }
    .diagnostics { list-style: none; padding: 0; font-family: ui-monospace, Consolas, monospace; font-size: 0.85rem; color: var(--bad); }
    pre.il { background: var(--surface); padding: 0.6rem; border-radius: 6px; overflow-x: auto; font-size: 0.85rem; }
    h3 { margin: 0.75rem 0 0.25rem; font-family: ui-monospace, Consolas, monospace; font-size: 0.95rem; }
  `,
})
export class IlExplorerComponent {
  private readonly api = inject(ApiService);

  protected readonly code = signal(DEFAULT_SAMPLE);
  protected readonly optimize = signal(false);
  protected readonly running = signal(false);
  protected readonly failed = signal(false);
  protected readonly result = signal<IlResult | null>(null);

  protected readonly groups = computed(() => {
    const map = new Map<string, IlMethod[]>();
    for (const m of this.result()?.methods ?? []) {
      const list = map.get(m.typeName) ?? [];
      list.push(m);
      map.set(m.typeName, list);
    }
    return [...map].map(([typeName, methods]) => ({ typeName, methods }));
  });

  private requestSeq = 0;

  protected run(): void {
    if (this.running()) return;
    const seq = ++this.requestSeq;
    this.running.set(true);
    this.failed.set(false);
    this.api.disassemble(this.code(), this.optimize()).subscribe({
      next: r => {
        if (seq !== this.requestSeq) return;
        this.result.set(r);
        this.running.set(false);
      },
      error: () => {
        if (seq !== this.requestSeq) return;
        this.failed.set(true);
        this.running.set(false);
      },
    });
  }
}
