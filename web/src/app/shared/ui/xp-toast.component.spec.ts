import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { rankById, reward, rewardsState } from '../../core/rewards.fixtures';
import { RewardsService } from '../../core/rewards.service';
import { XpToastComponent } from './xp-toast.component';

function setup() {
  TestBed.configureTestingModule({
    imports: [XpToastComponent],
    providers: [{ provide: ApiService, useValue: { getRewards: () => of(rewardsState()) } }],
  });
  const f = TestBed.createComponent(XpToastComponent);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, svc: TestBed.inject(RewardsService) };
}

describe('XpToastComponent', () => {
  it('announces "+N XP" in a status region', () => {
    const { f, el, svc } = setup();
    expect(el.querySelector('[role="status"]')).not.toBeNull();
    expect(el.querySelector('.toast')).toBeNull();
    svc.handle(reward({ xpGained: 5 }));
    f.detectChanges();
    expect(el.querySelector('[role="status"] .toast')?.textContent).toContain('+5 XP');
  });

  it('shows only "+N XP" on a level-up (the dialog names the rank)', () => {
    const { f, el, svc } = setup();
    svc.handle(reward({ xpGained: 25, leveledUp: true, rank: rankById('demigod') }));
    f.detectChanges();
    expect(el.querySelector('.toast')?.textContent).toContain('+25 XP');
    expect(el.querySelector('.toast')?.textContent).not.toContain('Demigod');
  });
});
