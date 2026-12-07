import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { rankById, reward, rewardsState } from '../../core/rewards.fixtures';
import { RewardsService } from '../../core/rewards.service';
import { LevelUpDialogComponent } from './level-up-dialog.component';

@Component({
  imports: [LevelUpDialogComponent],
  template: `<button class="opener">Grade</button><app-level-up-dialog />`,
})
class Host {}

async function setup() {
  TestBed.configureTestingModule({
    imports: [Host],
    providers: [provideRouter([]), { provide: ApiService, useValue: { getRewards: () => of(rewardsState()) } }],
  });
  const f = TestBed.createComponent(Host);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const svc = TestBed.inject(RewardsService);
  const opener = el.querySelector('.opener') as HTMLButtonElement;
  opener.focus();
  svc.handle(reward({ xpGained: 25, leveledUp: true, rank: rankById('demigod') }));
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
  return { f, el, svc, opener };
}

const key = (target: Element, k: string, shiftKey = false) => {
  const e = new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true });
  target.dispatchEvent(e);
  return e;
};

describe('LevelUpDialogComponent', () => {
  it('shows the new rank in a modal dialog and focuses Continue', async () => {
    const { el } = await setup();
    const dialog = el.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('You ascended to Demigod');
    expect(dialog.textContent).toContain('Demigod title');
    expect(dialog.textContent).toContain('Demigod lore.');
    expect(dialog.querySelector('app-rank-emblem')).not.toBeNull();
    expect(document.activeElement?.textContent).toContain('Continue');
  });

  it('closes on Esc and returns focus', async () => {
    const { f, el, svc, opener } = await setup();
    key(el.querySelector('[role="dialog"]')!, 'Escape');
    f.detectChanges();
    expect(svc.levelUp()).toBeNull();
    expect(el.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('closes on Continue and traps Tab inside the dialog', async () => {
    const { f, el, svc, opener } = await setup();
    const dialog = el.querySelector('[role="dialog"]')!;
    const focusables = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button'));
    const [first, last] = [focusables[0], focusables[focusables.length - 1]];
    last.focus();
    expect(key(last, 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    expect(key(first, 'Tab', true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(last);
    (Array.from(dialog.querySelectorAll('button')).find(b => b.textContent!.includes('Continue')) as HTMLElement).click();
    f.detectChanges();
    expect(svc.levelUp()).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});
