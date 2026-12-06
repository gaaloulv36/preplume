import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

const DISMISSED_KEY = 'preplume:demo-banner-dismissed';

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-demo-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="demo-banner" role="status">
        <span>Demo — progress is saved in this browser only. The code judge and IL Explorer need the full app.</span>
        <button type="button" (click)="dismiss()" aria-label="Dismiss demo notice">Dismiss</button>
      </div>
    }
  `,
  styles: `
    .demo-banner {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 8px 16px;
      font-size: 13px;
      background: var(--accent-soft, #fef3c7);
      color: var(--text, #1f2937);
      border-bottom: 1px solid var(--border, #e5e7eb);
    }
    button {
      font: inherit;
      cursor: pointer;
      background: transparent;
      color: inherit;
      border: 1px solid currentColor;
      border-radius: 6px;
      padding: 2px 8px;
    }
  `,
})
export class DemoBannerComponent {
  protected readonly visible = signal(!wasDismissed());

  protected dismiss(): void {
    try {
      sessionStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
    this.visible.set(false);
  }
}
