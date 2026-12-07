import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { ApiService } from './api.service';
import { RewardsDto } from './api.models';
import { rankById, reward, rewardsState } from './rewards.fixtures';
import { RewardsService } from './rewards.service';

function setup(getRewards: () => unknown = () => of(rewardsState())) {
  const spy = vi.fn(getRewards);
  TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: { getRewards: spy } }] });
  return { svc: TestBed.inject(RewardsService), getRewards: spy };
}

describe('RewardsService', () => {
  afterEach(() => vi.useRealTimers());

  it('handle(null) does nothing', () => {
    const { svc, getRewards } = setup();
    svc.handle(null);
    svc.handle(undefined);
    expect(svc.toast()).toBeNull();
    expect(svc.levelUp()).toBeNull();
    expect(getRewards).not.toHaveBeenCalled();
  });

  it('handle with xp shows the toast and calls refresh', () => {
    const { svc, getRewards } = setup();
    svc.handle(reward({ xpGained: 5 }));
    expect(svc.toast()?.xp).toBe(5);
    expect(getRewards).toHaveBeenCalledTimes(1);
    expect(svc.state()?.totalXp).toBe(180); // refreshed from the API
    expect(svc.levelUp()).toBeNull();
  });

  it('handle with leveledUp opens the dialog and keeps the toast to just the XP', () => {
    const { svc } = setup();
    const demigod = rankById('demigod');
    svc.handle(reward({ xpGained: 25, leveledUp: true, rank: demigod, totalXp: 405 }));
    expect(svc.levelUp()).toEqual(demigod);
    expect(svc.toast()).toEqual({ xp: 25, id: svc.toast()!.id });
    svc.dismissLevelUp();
    expect(svc.levelUp()).toBeNull();
  });

  it('merges rapid rewards into one toast and hides it within 2.5 s', () => {
    vi.useFakeTimers();
    const { svc } = setup();
    svc.handle(reward({ xpGained: 5 }));
    const id = svc.toast()!.id;
    vi.advanceTimersByTime(1000);
    svc.handle(reward({ xpGained: 10 }));
    expect(svc.toast()).toEqual({ xp: 15, id });
    vi.advanceTimersByTime(2500);
    expect(svc.toast()).toBeNull();
  });

  it('updates the state optimistically before the refresh answers', () => {
    const pending = new Subject<RewardsDto>();
    let calls = 0;
    const { svc } = setup(() => (calls++ === 0 ? of(rewardsState()) : pending));
    svc.refresh();
    svc.handle(reward({ xpGained: 5, totalXp: 185 }));
    expect(svc.state()?.totalXp).toBe(185);
    expect(svc.state()?.todayXp).toBe(25);
    pending.next(rewardsState({ totalXp: 190 }));
    expect(svc.state()?.totalXp).toBe(190);
  });

  it('refresh failures are quiet and flag an error only when there is no data', () => {
    const { svc } = setup(() => throwError(() => new Error('down')));
    svc.refresh();
    expect(svc.state()).toBeNull();
    expect(svc.error()).toBe(true);
  });
});
