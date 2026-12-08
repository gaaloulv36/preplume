import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CardLevel } from '../../core/api.models';
import { LEVEL_LABELS, LevelBadgeComponent } from './level-badge.component';

@Component({
  imports: [LevelBadgeComponent],
  template: `@for (l of levels; track l) { <app-level-badge [level]="l" /> }`,
})
class Host {
  levels: CardLevel[] = ['junior', 'mid', 'senior', 'olympian'];
}

describe('LevelBadgeComponent', () => {
  it('renders all four levels with their labels', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const chips = [...(f.nativeElement as HTMLElement).querySelectorAll('.level')];
    expect(chips.map((c) => c.textContent?.trim())).toEqual(['Junior', 'Mid-level', 'Senior', 'Olympian']);
    expect(chips.map((c) => c.getAttribute('data-level'))).toEqual(['junior', 'mid', 'senior', 'olympian']);
    expect(chips.every((c) => c.getAttribute('title')?.startsWith('Interview level:'))).toBe(true);
  });

  it('gives only Olympian the mythic style and an icon', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const chips = [...(f.nativeElement as HTMLElement).querySelectorAll('.level')];
    expect(chips.map((c) => c.classList.contains('olympian'))).toEqual([false, false, false, true]);
    expect(chips[3].querySelector('app-icon')).toBeTruthy();
    expect(chips[0].querySelector('app-icon')).toBeNull();
  });

  it('exposes the labels', () => {
    expect(LEVEL_LABELS).toEqual({ junior: 'Junior', mid: 'Mid-level', senior: 'Senior', olympian: 'Olympian' });
  });
});
