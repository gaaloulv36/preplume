import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageHeaderComponent } from './page-header.component';

@Component({
  imports: [PageHeaderComponent],
  template: `<app-page-header title="Questions" [subtitle]="sub"><button class="act">Go</button></app-page-header>`,
})
class Host {
  sub: string | undefined = 'Pick a section';
}

describe('PageHeaderComponent', () => {
  it('renders the title as h1, the subtitle and projected actions', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('h1')!.textContent?.trim()).toBe('Questions');
    expect(el.querySelector('.subtitle')!.textContent?.trim()).toBe('Pick a section');
    expect(el.querySelector('.actions button.act')).toBeTruthy();
  });

  it('omits the subtitle when not provided', () => {
    const f = TestBed.createComponent(Host);
    f.componentInstance.sub = undefined;
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.subtitle')).toBeNull();
  });

  it('does not leak a native tooltip from a static title attribute', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('app-page-header')!.hasAttribute('title')).toBe(false);
  });
});
