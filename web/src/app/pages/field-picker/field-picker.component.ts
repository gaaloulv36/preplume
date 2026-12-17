import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Track } from '../../core/api.models';
import { fieldAccent, fieldAccentSoft } from '../../core/field-accent';
import { FieldService } from '../../core/field.service';
import { IconComponent } from '../../shared/ui/icon.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

/**
 * First-run (and "Change field") screen: one card per field. Coming-soon fields are shown but
 * disabled; the current (or first ready) field is pre-selected. Continue stores it and opens the dashboard.
 */
@Component({
  selector: 'app-field-picker',
  imports: [IconComponent, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="picker">
      <img class="logo" src="favicon.svg" alt="" width="40" height="40" />
      <h1>What are you preparing for?</h1>
      <p class="lead">Pick your field. Questions, study, mock interviews and the dashboard follow it. You can switch any time from the sidebar.</p>

      @if (field.tracks().length === 0) {
        @if (failed()) {
          <p class="error" role="alert">Could not load the fields. Is the backend running on :5080?</p>
          <button type="button" class="btn btn-secondary retry" (click)="retry()">Try again</button>
        } @else {
          <div class="card"><app-skeleton [lines]="3" /></div>
        }
      } @else {
        <ul class="cards" aria-label="Fields">
          @for (t of field.tracks(); track t.id) {
            <li>
            <button
              type="button"
              class="field-card"
              [class.selected]="t.id === selected()"
              [attr.aria-pressed]="t.id === selected()"
              [attr.aria-disabled]="t.status !== 'ready' ? 'true' : null"
              [style.--field]="accent(t)"
              (click)="pick(t)"
            >
              <span class="bubble" [style.background]="soft(t)"><app-icon [name]="t.icon" [size]="22" /></span>
              <span class="text">
                <span class="name">{{ t.name }}</span>
                <span class="desc">{{ t.description }}</span>
              </span>
              @if (t.status !== 'ready') {
                <span class="badge">Coming soon</span>
              } @else if (t.cardCount > 0) {
                <span class="count">{{ t.cardCount }} questions</span>
              }
            </button>
            </li>
          }
        </ul>
        <button type="button" class="btn continue" [disabled]="!selected() || saving()" (click)="continue()">
          Continue <app-icon name="arrow-right" [size]="16" />
        </button>
        @if (saveFailed()) {
          <p class="error" role="alert">Could not save your choice. Please try again.</p>
        }
      }
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100dvh; padding: var(--space-6) var(--space-4); }
    .picker { max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; text-align: center; gap: var(--space-3); }
    .logo { border-radius: var(--radius-md); box-shadow: var(--shadow-sm); }
    h1 { margin: var(--space-2) 0 0; font-size: var(--text-2xl); letter-spacing: -0.02em; line-height: 1.2; }
    .lead { margin: 0 0 var(--space-3); color: var(--text-muted); max-width: 52ch; }
    .cards { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); width: 100%; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); }
    li { display: flex; }
    .field-card {
      width: 100%; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: var(--space-1) var(--space-3);
      padding: var(--space-4); border: 2px solid var(--border); border-radius: var(--radius-lg);
      background: var(--surface); color: var(--text); font: inherit; text-align: left; cursor: pointer;
      transition: border-color var(--duration), box-shadow var(--duration);
      &:hover:not([aria-disabled]) { border-color: color-mix(in srgb, var(--field) 50%, var(--border)); }
      &:focus-visible { outline: none; box-shadow: var(--focus-ring); }
      &.selected { border-color: var(--field); box-shadow: 0 0 0 3px color-mix(in srgb, var(--field) 25%, transparent); }
      &[aria-disabled] { cursor: not-allowed; opacity: 0.6; }
    }
    .bubble { display: grid; place-items: center; width: 44px; height: 44px; border-radius: var(--radius-md); color: var(--field); grid-row: span 2; }
    .text { display: flex; flex-direction: column; gap: var(--space-1); }
    .name { font-weight: 700; }
    .desc { color: var(--text-muted); font-size: var(--text-sm); }
    .badge, .count { grid-column: 2; justify-self: start; font-size: var(--text-xs); color: var(--text-muted); }
    .badge { padding: 2px var(--space-2); border: 1px solid var(--border); border-radius: 999px; font-weight: 600; }
    .continue { margin-top: var(--space-3); min-width: 200px; justify-content: center; }
    .error { color: var(--warn); }
  `,
})
export class FieldPickerComponent {
  protected readonly field = inject(FieldService);
  private readonly router = inject(Router);

  private readonly choice = signal<string | null>(null);
  protected readonly failed = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveFailed = signal(false);
  /** The user's pick, else the current field (the first ready one on first run). */
  protected readonly selected = computed(() => this.choice() ?? this.field.current()?.id ?? null);
  protected readonly accent = (t: Track) => fieldAccent(t.accent);
  protected readonly soft = (t: Track) => fieldAccentSoft(t.accent);

  constructor() {
    this.retry();
  }

  protected retry(): void {
    // Sent here only because the saved choice could not be loaded: somebody who has one goes on.
    const recovering = this.field.failed();
    this.failed.set(false);
    this.field.load().subscribe(() => {
      this.failed.set(this.field.tracks().length === 0);
      if (recovering && this.field.hasChosen()) void this.router.navigateByUrl('/');
    });
  }

  protected pick(t: Track): void {
    if (t.status === 'ready') this.choice.set(t.id);
  }

  protected continue(): void {
    const id = this.selected();
    if (!id) return;
    this.saving.set(true);
    this.saveFailed.set(false);
    this.field.select(id).subscribe({
      next: () => void this.router.navigateByUrl('/'),
      error: () => {
        this.saving.set(false);
        this.saveFailed.set(true);
      },
    });
  }
}
