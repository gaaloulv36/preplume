import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { ApiService } from './core/api.service';

@Component({ template: '' })
class Stub {}

const q = (root: unknown, sel: string) => Array.from((root as HTMLElement).querySelectorAll(sel)) as HTMLElement[];

describe('App shell', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
  });

  it('renders the eight sidebar links with their destinations', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = q(fixture.nativeElement, 'aside nav a');
    expect(links.map(a => a.getAttribute('title'))).toEqual([
      'Dashboard', 'Questions', 'Soft Skills', 'Algorithms', '.NET Internals', 'IL Explorer', 'Job Match', 'Mock Interviews',
    ]);
    expect(links.map(a => a.getAttribute('href'))).toEqual([
      '/', '/questions', '/soft-skills', '/problems?section=algorithms', '/problems?section=dotnet-internals',
      '/il', '/job-match', '/interviews',
    ]);
    // every link carries an icon and a visible label
    expect(links.every(a => a.querySelector('app-icon') && a.querySelector('.label'))).toBe(true);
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
    const active = q(fixture.nativeElement, 'aside nav a.active').map(a => a.getAttribute('title'));
    expect(active).toEqual(['.NET Internals']);
  });

  it('highlights Mock Interviews on a single interview page', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'interview/:id', component: Stub }, { path: 'interviews', component: Stub }])],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/interview/abc');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q(fixture.nativeElement, 'aside nav a.active').map(a => a.getAttribute('title'))).toEqual(['Mock Interviews']);
  });

  it('the sidebar theme toggle flips data-theme on <html>', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    const toggle = (fixture.nativeElement as HTMLElement).querySelector('aside .theme-toggle') as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('light');
    toggle.click();
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});

describe('App routes', () => {
  it('redirects /cards to /questions, preserving query params', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: ApiService,
          useValue: {
            getProgress: () => of({ topics: [], problems: [], streakDays: 0, sections: [], lessons: { completed: 0, total: 0 } }),
            getDueCards: () => of([]),
            getCards: () => of([]),
            getSessions: () => of([]),
          },
        },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/cards?foo=a');
    expect(router.url).toBe('/questions?foo=a');
  });

  it('registers the new destinations', () => {
    const paths = routes.map(r => r.path);
    for (const p of ['questions', 'questions/:sectionId', 'soft-skills', 'soft-skills/:lessonId', 'interviews']) {
      expect(paths).toContain(p);
    }
  });
});
