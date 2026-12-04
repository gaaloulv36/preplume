import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EmptyStateComponent } from './empty-state.component';

@Component({
  imports: [EmptyStateComponent],
  template: `<app-empty-state icon="inbox" title="Nothing here" message="Try later"><a class="cta">Go</a></app-empty-state>`,
})
class Host {}

describe('EmptyStateComponent', () => {
  it('renders icon, title, message and projected action', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('app-icon')).toBeTruthy();
    expect(el.querySelector('.title')!.textContent?.trim()).toBe('Nothing here');
    expect(el.querySelector('.message')!.textContent?.trim()).toBe('Try later');
    expect(el.querySelector('.action a.cta')).toBeTruthy();
  });

  it('does not leak a native tooltip from a static title attribute', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('app-empty-state')!.hasAttribute('title')).toBe(false);
  });
});
