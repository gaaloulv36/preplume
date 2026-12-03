import { TestBed } from '@angular/core/testing';
import { ProgressRingComponent } from './progress-ring.component';

function render(inputs: Record<string, unknown>) {
  const f = TestBed.createComponent(ProgressRingComponent);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('ProgressRingComponent', () => {
  it('renders an svg img with the percent as aria-label', () => {
    const el = render({ percent: 42 });
    const svg = el.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('42%');
    expect(el.textContent).toContain('42%');
  });

  it('clamps values above 100', () => {
    expect(render({ percent: 120 }).querySelector('svg')!.getAttribute('aria-label')).toBe('100%');
  });

  it('clamps negative values and NaN to 0', () => {
    expect(render({ percent: -5 }).querySelector('svg')!.getAttribute('aria-label')).toBe('0%');
    expect(render({ percent: NaN }).querySelector('svg')!.getAttribute('aria-label')).toBe('0%');
  });

  it('sizes the svg and draws the arc proportionally', () => {
    const el = render({ percent: 25, size: 80, stroke: 8 });
    const svg = el.querySelector('svg')!;
    expect(svg.getAttribute('width')).toBe('80');
    const arc = el.querySelector('circle.value')!;
    const r = (80 - 8) / 2;
    const c = 2 * Math.PI * r;
    expect(Number(arc.getAttribute('stroke-dasharray'))).toBeCloseTo(c);
    expect(Number(arc.getAttribute('stroke-dashoffset'))).toBeCloseTo(c * 0.75);
  });

  it('shows an optional label instead of the percent text', () => {
    const el = render({ percent: 10, label: 'Ready' });
    expect(el.querySelector('.ring-label')!.textContent?.trim()).toBe('Ready');
  });
});
