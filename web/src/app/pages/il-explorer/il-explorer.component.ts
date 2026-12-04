import { Component, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { IlMethod, IlResult } from '../../core/api.models';
import { CodeEditorComponent } from '../../shared/code-editor.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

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
  imports: [CodeEditorComponent, PageHeaderComponent, EmptyStateComponent],
  template: `
    <app-page-header title="IL Explorer" subtitle="Compile C# and inspect the IL the compiler emits, in Debug or Release." />
    <app-code-editor [(value)]="code" />
    <div class="actions">
      <div class="toggle" role="group" aria-label="Configuration">
        <button class="debug" [class.active]="!optimize()" [attr.aria-pressed]="!optimize()" (click)="optimize.set(false)">Debug</button>
        <button class="release" [class.active]="optimize()" [attr.aria-pressed]="optimize()" (click)="optimize.set(true)">Release</button>
      </div>
      <button class="btn show" [disabled]="running()" (click)="run()">
        @if (running()) { <span class="spinner"></span> Compiling… } @else { Show IL }
      </button>
    </div>
    @if (failed()) { <p class="error" role="alert">Could not disassemble. Please try again.</p> }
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
      @if (!r.diagnostics.length && !r.methods.length) { <app-empty-state icon="inbox" title="No methods found" message="The code compiled, but it declares no methods to show." /> }
    }
  `,
  styles: `
    .actions { display: flex; gap: var(--space-4); align-items: center; margin: var(--space-3) 0 var(--space-5); flex-wrap: wrap; }
    .toggle { display: inline-flex; padding: 2px; gap: 2px; border-radius: var(--radius-md); background: var(--surface-2); border: 1px solid var(--border); }
    .toggle button { border: 0; background: transparent; color: var(--text-muted); border-radius: var(--radius-sm); padding: var(--space-1) var(--space-4); &.active { font-weight: 600; color: var(--accent-contrast); background: var(--accent); } }
    .btn:disabled { cursor: wait; }
    .spinner { display: inline-block; width: 0.9em; height: 0.9em; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin 0.8s linear infinite; vertical-align: -0.1em; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .error { color: var(--warn); }
    .diagnostics { list-style: none; padding: 0; font-family: var(--font-mono); font-size: var(--text-sm); color: var(--bad); }
    pre.il { margin: 0 0 var(--space-3); font-size: var(--text-sm); }
    .type h2 { font-size: var(--text-lg); margin-top: var(--space-6); }
    h3 { margin: var(--space-3) 0 var(--space-1); font-family: var(--font-mono); font-size: var(--text-base); }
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
