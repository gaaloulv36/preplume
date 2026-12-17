import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { fakeAuth } from '../../core/auth.fixtures';
import { AUTH_CLIENT } from '../../core/auth.service';
import { FIELD_STORAGE_KEY, FieldService } from '../../core/field.service';
import { TRACKS, track } from '../../core/field.fixtures';
import { FieldSwitcherComponent } from './field-switcher.component';

const tracks = [...TRACKS, track('data', { name: 'Data Science', icon: 'database' })];

async function setup(providers: unknown[] = [], api = {}) {
  localStorage.setItem(FIELD_STORAGE_KEY, 'software');
  TestBed.configureTestingModule({
    imports: [FieldSwitcherComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: { getTracks: () => of(tracks), getSections: () => of([]), ...api } }, ...(providers as [])],
  });
  TestBed.inject(FieldService).load().subscribe();
  const f = TestBed.createComponent(FieldSwitcherComponent);
  f.detectChanges();
  await f.whenStable();
  return { f, el: f.nativeElement as HTMLElement };
}

const button = (el: HTMLElement) => el.querySelector('button.trigger') as HTMLButtonElement;

describe('FieldSwitcherComponent', () => {
  beforeEach(() => localStorage.clear());

  it('shows the current field on a menu button', async () => {
    const { el } = await setup();
    const b = button(el);
    expect(b.getAttribute('aria-haspopup')).toBe('menu');
    expect(b.getAttribute('aria-expanded')).toBe('false');
    expect(b.textContent).toContain('Software Engineering');
    expect(b.getAttribute('title')).toContain('Software Engineering');
    expect(el.querySelector('[role=menu]')).toBeNull();
  });

  it('lists every field as a radio item, coming soon ones disabled, plus a Change field link', async () => {
    const { f, el } = await setup();
    button(el).click();
    f.detectChanges();
    expect(button(el).getAttribute('aria-expanded')).toBe('true');
    const items = Array.from(el.querySelectorAll<HTMLElement>('[role=menu] [role=menuitemradio]'));
    expect(items.map(i => i.querySelector('.item-name')!.textContent!.trim())).toEqual([
      'Software Engineering', 'Mechanical Engineering', 'Data Science',
    ]);
    expect(items[0].getAttribute('aria-checked')).toBe('true');
    expect(items[1].getAttribute('aria-disabled')).toBe('true');
    expect(items[1].textContent).toContain('Coming soon');
    const change = el.querySelector('[role=menu] a[role=menuitem]')!;
    expect(change.textContent).toContain('Change field');
    expect(change.getAttribute('href')).toBe('/welcome');
  });

  it('ignores disabled items and switches to a ready field', async () => {
    const { f, el } = await setup();
    const field = TestBed.inject(FieldService);
    button(el).click();
    f.detectChanges();
    let items = el.querySelectorAll<HTMLElement>('[role=menuitemradio]');
    items[1].click();
    f.detectChanges();
    expect(field.trackId()).toBe('software');
    items = el.querySelectorAll<HTMLElement>('[role=menuitemradio]');
    items[2].click();
    f.detectChanges();
    expect(field.trackId()).toBe('data');
    expect(localStorage.getItem(FIELD_STORAGE_KEY)).toBe('data');
    expect(el.querySelector('[role=menu]')).toBeNull();
    expect(button(el).textContent).toContain('Data Science');
  });

  it('saves the new field to the account, and says so when that fails', async () => {
    const saveSettings = vi.fn().mockReturnValueOnce(throwError(() => new Error('down'))).mockReturnValue(of({ fieldId: 'data' }));
    const { f, el } = await setup(
      [{ provide: AUTH_CLIENT, useValue: () => Promise.resolve(fakeAuth(null)) }],
      { getSettings: () => of({ fieldId: 'software' }), saveSettings },
    );
    const chooseData = () => {
      button(el).click();
      f.detectChanges();
      el.querySelectorAll<HTMLElement>('[role=menuitemradio]')[2].click();
      f.detectChanges();
    };
    chooseData();
    expect(button(el).textContent).toContain('Software Engineering');
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    chooseData();
    expect(saveSettings).toHaveBeenLastCalledWith({ fieldId: 'data' });
    expect(button(el).textContent).toContain('Data Science');
    expect(el.querySelector('[role=alert]')).toBeNull();
  });

  it('closes on an outside click', async () => {
    const { f, el } = await setup();
    button(el).click();
    f.detectChanges();
    document.body.click();
    f.detectChanges();
    expect(el.querySelector('[role=menu]')).toBeNull();
  });

  const key = (target: Element, k: string) => {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
    target.dispatchEvent(e);
    return e;
  };
  const focusedName = () => (document.activeElement?.querySelector('.item-name')?.textContent ?? '').trim();

  it('focuses the checked item on open', async () => {
    const { f, el } = await setup();
    button(el).click();
    f.detectChanges();
    expect(focusedName()).toBe('Software Engineering');
  });

  it('moves focus with Up, Down, Home and End, skipping disabled items', async () => {
    const { f, el } = await setup();
    button(el).click();
    f.detectChanges();
    const menu = el.querySelector('[role=menu]')!;
    key(menu, 'ArrowDown');
    expect(focusedName()).toBe('Data Science'); // Mechanical (coming soon) is skipped
    key(menu, 'ArrowDown');
    expect(focusedName()).toBe('Change field');
    key(menu, 'ArrowDown');
    expect(focusedName()).toBe('Software Engineering'); // wraps
    key(menu, 'ArrowUp');
    expect(focusedName()).toBe('Change field');
    key(menu, 'Home');
    expect(focusedName()).toBe('Software Engineering');
    key(menu, 'End');
    expect(focusedName()).toBe('Change field');
  });

  it('ArrowDown on the button opens the menu', async () => {
    const { f, el } = await setup();
    button(el).focus();
    key(button(el), 'ArrowDown');
    f.detectChanges();
    expect(el.querySelector('[role=menu]')).not.toBeNull();
    expect(focusedName()).toBe('Software Engineering');
  });

  it('Escape closes the menu, returns focus to the button and does not reach the document', async () => {
    const { f, el } = await setup();
    const docEscape = vi.fn();
    document.addEventListener('keydown', docEscape);
    button(el).click();
    f.detectChanges();
    key(document.activeElement!, 'Escape');
    f.detectChanges();
    document.removeEventListener('keydown', docEscape);
    expect(el.querySelector('[role=menu]')).toBeNull();
    expect(document.activeElement).toBe(button(el));
    expect(docEscape).not.toHaveBeenCalled();
  });

  it('choosing a field returns focus to the button', async () => {
    const { f, el } = await setup();
    button(el).click();
    f.detectChanges();
    el.querySelectorAll<HTMLElement>('[role=menuitemradio]')[2].click();
    f.detectChanges();
    expect(document.activeElement).toBe(button(el));
  });

  it('closes when focus leaves the menu', async () => {
    const { f, el } = await setup();
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    button(el).click();
    f.detectChanges();
    outside.focus();
    f.detectChanges();
    outside.remove();
    expect(el.querySelector('[role=menu]')).toBeNull();
  });

  it('closes on resize', async () => {
    const { f, el } = await setup();
    button(el).click();
    f.detectChanges();
    window.dispatchEvent(new Event('resize'));
    f.detectChanges();
    expect(el.querySelector('[role=menu]')).toBeNull();
  });
});
