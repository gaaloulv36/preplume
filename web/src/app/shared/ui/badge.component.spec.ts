import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BadgeComponent } from './badge.component';

@Component({
  imports: [BadgeComponent],
  template: `<app-badge tone="good">Solved</app-badge><app-badge>Plain</app-badge>`,
})
class Host {}

describe('BadgeComponent', () => {
  it('projects content and applies the tone class (default when omitted)', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const badges = (f.nativeElement as HTMLElement).querySelectorAll('.badge');
    expect(badges[0].textContent?.trim()).toBe('Solved');
    expect(badges[0].classList).toContain('tone-good');
    expect(badges[1].classList).toContain('tone-default');
  });
});
