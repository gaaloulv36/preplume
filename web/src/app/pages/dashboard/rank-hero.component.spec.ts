import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { rankById, rewardsState } from '../../core/rewards.fixtures';
import { RankHeroComponent } from './rank-hero.component';

function setup(getRewards: () => unknown) {
  TestBed.configureTestingModule({
    imports: [RankHeroComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: { getRewards } }],
  });
  const f = TestBed.createComponent(RankHeroComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('RankHeroComponent', () => {
  it('renders the emblem, rank, XP bar and the daily ring', () => {
    const el = setup(() => of(rewardsState()));
    expect(el.querySelector('app-rank-emblem')).not.toBeNull();
    expect(text(el.querySelector('.rank-name'))).toBe('Hero');
    expect(text(el.querySelector('.rank-title'))).toBe('Hero title');
    expect(text(el.querySelector('.xp-count'))).toBe('180 / 400 XP');
    expect(el.querySelector('app-progress-bar [role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('12');
    expect(text(el.querySelector('app-progress-ring .ring-label'))).toBe('20/50');
    expect(el.querySelector('a[href="/ranks"]')).not.toBeNull();
  });

  it('shows Zeus stars instead of a next-rank target', () => {
    const el = setup(() => of(rewardsState({ totalXp: 15500, rank: rankById('zeus'), nextRank: null, stars: 2, progressPercent: 16 })));
    expect(text(el.querySelector('.xp-count'))).toContain('Zeus ★2');
  });

  it('hides the star count at Zeus with 0 stars', () => {
    const el = setup(() => of(rewardsState({ totalXp: 9000, rank: rankById('zeus'), nextRank: null, stars: 0, progressPercent: 0 })));
    expect(text(el.querySelector('.xp-count'))).toBe('Zeus · 9,000 XP');
    expect(el.textContent).not.toContain('★0');
  });

  it('shows its own skeleton while loading', () => {
    const el = setup(() => NEVER);
    expect(el.querySelector('app-skeleton')).not.toBeNull();
  });

  it('shows a quiet fallback when the rewards API fails', () => {
    const el = setup(() => throwError(() => new Error('down')));
    expect(el.querySelector('.fallback')).not.toBeNull();
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });
});
