import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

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
});
