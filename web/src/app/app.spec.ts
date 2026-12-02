import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';

@Component({ template: '' })
class Stub {}

describe('App shell', () => {
  it('renders the six nav links', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const labels = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav a')).map(a =>
      a.textContent?.trim(),
    );
    expect(labels).toEqual([
      'Dashboard', 'Question Bank', 'Algorithms', '.NET Internals', 'IL Explorer', 'Job Match',
    ]);
  });

  it('marks only the link matching the section query param as active', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'problems', component: Stub }, { path: '', component: Stub }])],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/problems?section=dotnet-internals');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const active = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav a.active')).map(a =>
      a.textContent?.trim(),
    );
    expect(active).toEqual(['.NET Internals']);
  });
});
