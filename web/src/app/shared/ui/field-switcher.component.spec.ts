import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { FIELD_STORAGE_KEY, FieldService } from '../../core/field.service';
import { TRACKS, track } from '../../core/field.fixtures';
import { FieldSwitcherComponent } from './field-switcher.component';

const tracks = [...TRACKS, track('data', { name: 'Data Science', icon: 'database' })];

async function setup() {
  localStorage.setItem(FIELD_STORAGE_KEY, 'software');
  TestBed.configureTestingModule({
    imports: [FieldSwitcherComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: { getTracks: () => of(tracks), getSections: () => of([]) } }],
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

  it('closes on Escape and on an outside click', async () => {
    const { f, el } = await setup();
    button(el).click();
    f.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    f.detectChanges();
    expect(el.querySelector('[role=menu]')).toBeNull();
    button(el).click();
    f.detectChanges();
    document.body.click();
    f.detectChanges();
    expect(el.querySelector('[role=menu]')).toBeNull();
  });
});
