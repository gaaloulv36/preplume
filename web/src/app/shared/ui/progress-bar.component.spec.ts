import { TestBed } from '@angular/core/testing';
import { ProgressBarComponent } from './progress-bar.component';

function render(inputs: Record<string, unknown>) {
  const f = TestBed.createComponent(ProgressBarComponent);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('ProgressBarComponent', () => {
  it('exposes progressbar semantics with a clamped value', () => {
    const bar = render({ percent: 150 }).querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('100');
    expect(bar.getAttribute('aria-valuemin')).toBe('0');
    expect(bar.getAttribute('aria-valuemax')).toBe('100');
  });

  it('sets the fill width and tone class', () => {
    const el = render({ percent: 30, tone: 'good' });
    const fill = el.querySelector('.fill') as HTMLElement;
    expect(fill.style.width).toBe('30%');
    expect(el.querySelector('.track')!.classList).toContain('tone-good');
  });

  it('treats NaN as 0', () => {
    expect(render({ percent: NaN }).querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow')).toBe('0');
  });
});
