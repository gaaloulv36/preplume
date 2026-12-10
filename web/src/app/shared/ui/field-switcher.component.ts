import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Track } from '../../core/api.models';
import { fieldAccent, fieldAccentSoft } from '../../core/field-accent';
import { FieldService } from '../../core/field.service';
import { IconComponent } from './icon.component';

/**
 * Sidebar field switcher: a menu button showing the current field. Expanded in the sidebar and the
 * phone drawer; icon-only (with a tooltip) on the tablet rail. Coming-soon fields are disabled.
 */
@Component({
  selector: 'app-field-switcher',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'close()',
    '(document:click)': 'onDocumentClick($event)',
  },
  template: `
    @let cur = field.current();
    <button
      type="button"
      class="trigger"
      aria-haspopup="menu"
      aria-controls="field-menu"
      [attr.aria-expanded]="open()"
      [attr.aria-label]="'Field: ' + name() + '. Change field'"
      [title]="'Field: ' + name()"
      (click)="toggle()"
    >
      <span class="bubble" [style.color]="accent(cur)" [style.background]="soft(cur)">
        <app-icon [name]="cur?.icon ?? 'compass'" [size]="16" />
      </span>
      <span class="name">{{ name() }}</span>
      <app-icon class="chev" name="chevron-down" [size]="16" />
    </button>
    @if (open()) {
      <div class="menu" id="field-menu" role="menu" aria-label="Fields" [style.top.px]="pos().top" [style.left.px]="pos().left">
        @for (t of field.tracks(); track t.id) {
          <button
            type="button"
            role="menuitemradio"
            class="item"
            [attr.aria-checked]="t.id === cur?.id"
            [attr.aria-disabled]="t.status !== 'ready' ? 'true' : null"
            (click)="choose(t)"
          >
            <span class="bubble" [style.color]="accent(t)" [style.background]="soft(t)"><app-icon [name]="t.icon" [size]="16" /></span>
            <span class="item-name">{{ t.name }}</span>
            @if (t.status !== 'ready') {
              <span class="soon">Coming soon</span>
            } @else if (t.id === cur?.id) {
              <app-icon class="tick" name="check" [size]="16" />
            }
          </button>
        }
        <a class="item change" role="menuitem" routerLink="/welcome" (click)="close()">
          <span class="bubble"><app-icon name="compass" [size]="16" /></span>
          <span class="item-name">Change field</span>
        </a>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .trigger {
      display: flex; align-items: center; gap: var(--space-2); width: 100%;
      padding: var(--space-2); border: 1px solid var(--border); border-radius: var(--radius-md);
      background: var(--surface-2); color: var(--text); font: inherit; font-size: var(--text-sm); font-weight: 600;
      text-align: left; cursor: pointer;
      &:hover { border-color: color-mix(in srgb, var(--accent) 40%, var(--border)); }
      &:focus-visible { outline: none; box-shadow: var(--focus-ring); }
    }
    .bubble { display: grid; place-items: center; flex: none; width: 28px; height: 28px; border-radius: var(--radius-sm); color: var(--accent); background: var(--accent-soft); }
    .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chev { color: var(--text-muted); }
    .menu {
      position: fixed; z-index: 50; width: 260px; max-width: calc(100vw - 16px); padding: var(--space-1);
      display: flex; flex-direction: column; gap: 2px;
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-md); box-shadow: var(--shadow-md);
    }
    .item {
      display: flex; align-items: center; gap: var(--space-2); min-height: 44px; padding: var(--space-1) var(--space-2);
      border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text);
      font: inherit; font-size: var(--text-sm); text-align: left; text-decoration: none; cursor: pointer;
      &:hover:not([aria-disabled]), &:focus-visible { background: var(--surface-2); outline: none; text-decoration: none; }
      &[aria-disabled] { cursor: not-allowed; color: var(--text-muted); .bubble { opacity: 0.55; } }
    }
    .item-name { flex: 1; min-width: 0; }
    .soon { font-size: var(--text-xs); color: var(--text-muted); white-space: nowrap; }
    .tick { color: var(--good); }
    .change { border-top: 1px solid var(--border); border-radius: 0; margin-top: var(--space-1); padding-top: var(--space-2); color: var(--text-muted); }
    @media (min-width: 641px) and (max-width: 900px) {
      .trigger { justify-content: center; width: 44px; height: 44px; padding: 0; }
      .name, .chev { display: none; }
    }
  `,
})
export class FieldSwitcherComponent {
  protected readonly field = inject(FieldService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly open = signal(false);
  protected readonly pos = signal({ top: 0, left: 0 });
  protected readonly name = computed(() => this.field.current()?.name ?? 'Choose a field');
  protected readonly accent = (t: Track | null) => fieldAccent(t?.accent);
  protected readonly soft = (t: Track | null) => fieldAccentSoft(t?.accent);

  protected toggle(): void {
    if (this.open()) {
      this.close();
      return;
    }
    // The sidebar scrolls, so the menu is fixed-positioned next to the button: below it when the
    // sidebar is expanded, beside it on the narrow tablet rail.
    const r = this.host.nativeElement.querySelector('.trigger')!.getBoundingClientRect();
    const rail = r.width > 0 && r.width < 80;
    this.pos.set(rail ? { top: r.top, left: r.right + 8 } : { top: r.bottom + 4, left: r.left });
    this.open.set(true);
  }

  protected close(): void {
    this.open.set(false);
  }

  protected choose(t: Track): void {
    if (t.status !== 'ready') return;
    this.field.select(t.id);
    this.close();
  }

  protected onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }
}
