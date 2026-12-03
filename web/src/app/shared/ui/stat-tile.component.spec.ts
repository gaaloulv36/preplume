import { TestBed } from '@angular/core/testing';
import { StatTileComponent } from './stat-tile.component';

function render(inputs: Record<string, unknown>) {
  const f = TestBed.createComponent(StatTileComponent);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('StatTileComponent', () => {
  it('renders label, value and hint', () => {
    const el = render({ label: 'Due today', value: 12, hint: 'across 4 sections' });
    expect(el.querySelector('.label')!.textContent?.trim()).toBe('Due today');
    expect(el.querySelector('.value')!.textContent?.trim()).toBe('12');
    expect(el.querySelector('.hint')!.textContent?.trim()).toBe('across 4 sections');
  });

  it('applies the tone and renders the icon only when given', () => {
    const el = render({ label: 'Streak', value: '3 days', tone: 'warn', icon: 'flame' });
    expect(el.querySelector('.tile')!.classList).toContain('tone-warn');
    expect(el.querySelector('app-icon')).toBeTruthy();
    const plain = render({ label: 'X', value: 1 });
    expect(plain.querySelector('app-icon')).toBeNull();
    expect(plain.querySelector('.tile')!.classList).toContain('tone-default');
  });
});
