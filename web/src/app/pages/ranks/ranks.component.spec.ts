import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { RANKS, rewardsState } from '../../core/rewards.fixtures';
import { RanksComponent } from './ranks.component';

function setup(api: Record<string, unknown>) {
  TestBed.configureTestingModule({
    imports: [RanksComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: api }],
  });
  const f = TestBed.createComponent(RanksComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('RanksComponent', () => {
  it('lists 10 ranks and marks the current one', () => {
    const el = setup({ getRanks: () => of(RANKS), getRewards: () => of(rewardsState()) });
    const items = Array.from(el.querySelectorAll('li.rank'));
    expect(items.length).toBe(10);
    const current = el.querySelectorAll('li.rank.current');
    expect(current.length).toBe(1);
    expect(text(current[0].querySelector('.name'))).toBe('Hero');
    expect(current[0].getAttribute('aria-current')).toBe('step');
  });

  it('shows Zeus at the top, reached ranks highlighted and locked ones with the XP needed', () => {
    const el = setup({ getRanks: () => of(RANKS), getRewards: () => of(rewardsState()) });
    const items = Array.from(el.querySelectorAll('li.rank'));
    expect(text(items[0].querySelector('.name'))).toBe('Zeus');
    const mortal = items[9];
    expect(mortal.classList).toContain('reached');
    const demigod = items[7];
    expect(demigod.classList).toContain('locked');
    expect(text(demigod)).toContain('220 XP to go');
    expect(text(demigod)).toContain('Demigod lore.');
  });

  it('lists recent XP', () => {
    const el = setup({ getRanks: () => of(RANKS), getRewards: () => of(rewardsState()) });
    const recent = Array.from(el.querySelectorAll('.recent li')).map(text);
    expect(recent[0]).toContain('Reviewed a card');
    expect(recent[0]).toContain('+5 XP');
    expect(recent.length).toBe(2);
  });

  it('still shows the ladder when rewards fail', () => {
    const el = setup({ getRanks: () => of(RANKS), getRewards: () => throwError(() => new Error('x')) });
    expect(el.querySelectorAll('li.rank').length).toBe(10);
    expect(el.querySelector('li.rank.current')).toBeNull();
  });

  it('shows an error when the ladder fails to load', () => {
    const el = setup({ getRanks: () => throwError(() => new Error('x')), getRewards: () => of(rewardsState()) });
    expect(el.querySelector('li.rank')).toBeNull();
    expect(el.querySelector('app-empty-state')).not.toBeNull();
  });
});
