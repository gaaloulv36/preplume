import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RewardsService } from '../../core/rewards.service';
import { RankEmblemComponent } from './rank-emblem.component';

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Level-up celebration: a modal with the new rank's emblem, name, title and lore. Focus moves to
 * "Continue", Tab stays inside, Esc / Continue / the backdrop close it, and focus returns to
 * where it was. The entrance is a short fade-and-scale, off under reduced motion.
 */
@Component({
  selector: 'app-level-up-dialog',
  imports: [RouterLink, RankEmblemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onDocumentKey($event)' },
  template: `
    @if (rank(); as r) {
      <div class="overlay">
        <div class="backdrop" (click)="close()"></div>
        <div
          #dialog
          class="dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="level-up-title"
          aria-describedby="level-up-lore"
          (keydown)="onDialogKey($event)"
        >
          <div class="halo" aria-hidden="true"></div>
          <app-rank-emblem [icon]="r.icon" [size]="112" [glow]="true" />
          <p class="eyebrow">New rank reached</p>
          <h2 id="level-up-title">You ascended to <span class="name">{{ r.name }}</span></h2>
          <p class="title">{{ r.title }}</p>
          <p class="lore" id="level-up-lore">{{ r.lore }}</p>
          <div class="actions">
            <a class="btn btn-ghost" routerLink="/ranks" (click)="close(false)">See the ladder</a>
            <button #continueBtn type="button" class="btn" (click)="close()">Continue</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 70;
      display: grid;
      place-items: center;
      padding: var(--space-5);
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: color-mix(in srgb, var(--bg) 72%, transparent);
      backdrop-filter: blur(3px);
      animation: fade-in 160ms ease-out;
    }
    .dialog {
      position: relative;
      overflow: hidden;
      width: min(440px, 100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: var(--space-8) var(--space-7) var(--space-6);
      border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--border));
      border-radius: var(--radius-lg);
      background: var(--surface);
      box-shadow: var(--shadow-md);
      animation: pop-in 180ms ease-out;
    }
    .halo {
      position: absolute;
      inset: -40% -20% auto;
      height: 340px;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 26%, transparent), transparent);
      pointer-events: none;
    }
    app-rank-emblem { position: relative; margin-bottom: var(--space-5); }
    .eyebrow {
      position: relative;
      margin: 0 0 var(--space-1);
      color: var(--accent);
      font-size: var(--text-xs);
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    h2 { position: relative; margin: 0; font-size: var(--text-xl); font-weight: 700; letter-spacing: -0.02em; }
    .name {
      background: var(--accent-gradient);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      @media (forced-colors: active) { color: CanvasText; background: none; }
    }
    .title { position: relative; margin: var(--space-1) 0 var(--space-4); color: var(--text-muted); font-weight: 500; }
    .lore {
      position: relative;
      margin: 0 0 var(--space-6);
      padding-top: var(--space-4);
      border-top: 1px solid var(--border);
      line-height: 1.65;
    }
    .actions { position: relative; display: flex; gap: var(--space-2); justify-content: center; flex-wrap: wrap; }
    @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes pop-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) {
      .backdrop, .dialog { animation: none; }
    }
  `,
})
export class LevelUpDialogComponent {
  private readonly rewards = inject(RewardsService);
  protected readonly rank = this.rewards.levelUp;

  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly continueBtn = viewChild<ElementRef<HTMLButtonElement>>('continueBtn');
  private returnTo: HTMLElement | null = null;

  constructor() {
    // Runs once the dialog is rendered: remember the trigger, then move focus into the dialog.
    effect(() => {
      const btn = this.continueBtn()?.nativeElement;
      if (!btn || btn === document.activeElement) return;
      const active = document.activeElement;
      if (!this.dialog()?.nativeElement.contains(active)) {
        this.returnTo = active instanceof HTMLElement && active !== document.body ? active : null;
      }
      btn.focus();
    });
  }

  protected close(restoreFocus = true): void {
    this.rewards.dismissLevelUp();
    const target = this.returnTo;
    this.returnTo = null;
    if (restoreFocus && target?.isConnected) target.focus();
  }

  /** Keys inside the modal never reach page shortcuts (e.g. the study page's 1-4 grading). */
  protected onDialogKey(event: KeyboardEvent): void {
    this.handleKey(event);
    event.stopPropagation();
  }

  protected onDocumentKey(event: KeyboardEvent): void {
    if (this.rank()) this.handleKey(event);
  }

  private handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    } else if (event.key === 'Tab') {
      this.trapTab(event);
    }
  }

  private trapTab(event: KeyboardEvent): void {
    const dialog = this.dialog()?.nativeElement;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const outside = !dialog.contains(active);
    if (event.shiftKey && (active === first || outside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || outside)) {
      event.preventDefault();
      first.focus();
    }
  }
}
