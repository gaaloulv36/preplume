import { TestBed } from '@angular/core/testing';
import { RankEmblemComponent } from './rank-emblem.component';

function render(inputs: Record<string, unknown>) {
  const f = TestBed.createComponent(RankEmblemComponent);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('RankEmblemComponent', () => {
  it('renders the rank icon inside a medallion of the given size', () => {
    const el = render({ icon: 'shield', size: 72 });
    expect(el.querySelector('app-icon')?.getAttribute('data-icon')).toBe('shield');
    expect((el.querySelector('.medallion') as HTMLElement).style.width).toBe('72px');
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  it('dims a locked rank', () => {
    expect(render({ icon: 'zap', locked: true }).querySelector('.medallion.locked')).not.toBeNull();
  });
});
