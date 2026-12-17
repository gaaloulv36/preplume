import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Track } from '../../core/api.models';
import { fieldAccent, fieldAccentSoft } from '../../core/field-accent';
import { FieldService } from '../../core/field.service';
import { IconComponent } from './icon.component';

/**
 * Sidebar field switcher: a menu button showing the current field. Expanded in the sidebar and the
 * phone drawer; icon-only (with a tooltip) on the tablet rail. Coming-soon fields are disabled.
 * Menu-button pattern: opening focuses the checked item; Up/Down/Home/End move focus (skipping
 * disabled items); Escape or a choice closes and returns focus to the button; focus leaving closes.
 */
@Component({
  selector: 'app-field-switcher',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(window:resize)': 'close()',
    '(focusout)': 'onFocusOut($event)',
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
      (keydown)="onTriggerKey($event)"
    >
      <span class="bubble" [style.color]="accent(cur)" [style.background]="soft(cur)">
        <app-icon [name]="cur?.icon ?? 'compass'" [size]="16" />
      </span>
      <span class="name">{{ name() }}</span>
      <app-icon class="chev" name="chevron-down" [size]="16" />
    </button>
    @if (saveFailed()) {
      <p class="failed" role="alert">Could not change the field. Try again.</p>
    }
    @if (open()) {
      <div class="menu" id="field-menu" role="menu" aria-label="Fields" [style.top.px]="pos().top" [style.left.px]="pos().left"
        (keydown)="onMenuKey($event)">
        @for (t of field.tracks(); track t.id) {
          <button
            type="button"
            role="menuitemradio"
            class="item"
            tabindex="-1"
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
        <a class="item change" role="menuitem" tabindex="-1" routerLink="/welcome" (click)="close(true)">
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
    .failed { margin: var(--space-1) 0 0; color: var(--bad); font-size: var(--text-xs); }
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
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly open = signal(false);
  protected readonly saveFailed = signal(false);
  protected readonly pos = signal({ top: 0, left: 0 });
  protected readonly name = computed(() => this.field.current()?.name ?? 'Choose a field');
  protected readonly accent = (t: Track | null) => fieldAccent(t?.accent);
  protected readonly soft = (t: Track | null) => fieldAccentSoft(t?.accent);

  protected toggle(): void {
    if (this.open()) this.close(true);
    else this.openMenu('checked');
  }

  /** Closes the menu; `refocus` puts focus back on the button (Escape, a choice, a second click). */
  protected close(refocus = false): void {
    if (!this.open()) return;
    this.open.set(false);
    if (refocus) this.trigger().focus();
  }

  protected choose(t: Track): void {
    if (t.status !== 'ready') return;
    this.saveFailed.set(false);
    this.field.select(t.id).subscribe({ error: () => this.saveFailed.set(true) });
    this.close(true);
  }

  protected onTriggerKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.openMenu(event.key === 'ArrowUp' ? 'last' : 'checked');
    } else if (event.key === 'Escape' && this.open()) {
      event.stopPropagation(); // the phone drawer also closes on Escape; this one is ours
      this.close(true);
    }
  }

  protected onMenuKey(event: KeyboardEvent): void {
    const items = this.enabledItems();
    const at = items.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        event.stopPropagation(); // keep the phone drawer open
        this.close(true);
        return;
      case 'ArrowDown':
        next = items[(at + 1) % items.length];
        break;
      case 'ArrowUp':
        next = items[(at - 1 + items.length) % items.length];
        break;
      case 'Home':
        next = items[0];
        break;
      case 'End':
        next = items[items.length - 1];
        break;
      case 'Tab':
        this.close();
        return;
      default:
        return;
    }
    event.preventDefault();
    next?.focus();
  }

  protected onDocumentClick(event: Event): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  protected onFocusOut(event: FocusEvent): void {
    const to = event.relatedTarget as Node | null;
    if (this.open() && to && !this.host.nativeElement.contains(to)) this.close();
  }

  private openMenu(focus: 'checked' | 'last'): void {
    // The sidebar scrolls, so the menu is fixed-positioned next to the button: below it when the
    // sidebar is expanded, beside it on the narrow tablet rail. A resize closes it.
    const r = this.trigger().getBoundingClientRect();
    const rail = r.width > 0 && r.width < 80;
    this.pos.set(rail ? { top: r.top, left: r.right + 8 } : { top: r.bottom + 4, left: r.left });
    this.open.set(true);
    this.cdr.detectChanges(); // render the items now so one can take focus
    const items = this.enabledItems();
    const checked = items.find(i => i.getAttribute('aria-checked') === 'true');
    (focus === 'last' ? items[items.length - 1] : (checked ?? items[0]))?.focus();
  }

  private trigger(): HTMLButtonElement {
    return this.host.nativeElement.querySelector('.trigger') as HTMLButtonElement;
  }

  private enabledItems(): HTMLElement[] {
    return Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>('[role=menu] [role^=menuitem]:not([aria-disabled=true])'),
    );
  }
}
