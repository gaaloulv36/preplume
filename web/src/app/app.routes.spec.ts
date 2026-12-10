import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of } from 'rxjs';
import { ApiService } from './core/api.service';
import { routes } from './app.routes';
import { FIELD_STORAGE_KEY } from './core/field.service';
import { track } from './core/field.fixtures';

async function go(url: string) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: ApiService, useValue: { getSections: () => of([]), getSection: () => NEVER, getDueCards: () => NEVER, getCards: () => NEVER } },
    ],
  });
  await RouterTestingHarness.create(url);
  return TestBed.inject(Router).url;
}

describe('routes', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
  });

  it('/cards with a topic lands on the due study page for that topic', async () => {
    expect(await go('/cards?topic=x')).toBe('/questions/study?topic=x&mode=due');
  });

  it('/cards without a topic redirects to /questions keeping other params', async () => {
    expect(await go('/cards?foo=1')).toBe('/questions?foo=1');
    TestBed.resetTestingModule();
    expect(await go('/cards')).toBe('/questions');
  });

  it('/questions/study resolves to the study page, not a section', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: ApiService, useValue: { getSections: () => of([]), getSection: () => NEVER, getDueCards: () => NEVER, getCards: () => NEVER } },
      ],
    });
    const harness = await RouterTestingHarness.create('/questions/study?mode=due');
    expect(harness.routeNativeElement!.tagName.toLowerCase()).toBe('app-study');
  });
});

describe('routes — fields', () => {
  beforeEach(() => localStorage.clear());

  function configure(tracks = [track('plain', { name: 'Plain' })]) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: ApiService,
          useValue: { getTracks: () => of(tracks), getSections: () => of([]), getProblems: () => NEVER, getSessions: () => NEVER },
        },
      ],
    });
  }

  it('sends any route to /welcome on first run', async () => {
    configure();
    await RouterTestingHarness.create('/questions');
    expect(TestBed.inject(Router).url).toBe('/welcome');
  });

  it('does not redirect / once a field is stored', async () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'plain');
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: ApiService,
          useValue: {
            getTracks: () => of([track('plain')]), getProgress: () => NEVER, getSessions: () => NEVER,
            getProblems: () => NEVER, getLessons: () => NEVER, getRewards: () => NEVER,
          },
        },
      ],
    });
    const harness = await RouterTestingHarness.create('/');
    expect(TestBed.inject(Router).url).toBe('/');
    expect(harness.routeNativeElement!.tagName.toLowerCase()).toBe('app-dashboard');
  });

  it('renders the picker on /welcome', async () => {
    configure();
    const harness = await RouterTestingHarness.create('/welcome');
    expect(harness.routeNativeElement!.tagName.toLowerCase()).toBe('app-field-picker');
  });

  it.each(['/problems?section=algorithms', '/problems/two-sum', '/il'])(
    '%s renders the not-in-field page when the field lacks the feature',
    async url => {
      localStorage.setItem(FIELD_STORAGE_KEY, 'plain');
      configure();
      const harness = await RouterTestingHarness.create(url);
      expect(harness.routeNativeElement!.tagName.toLowerCase()).toBe('app-not-in-field');
      expect(harness.routeNativeElement!.textContent).toContain("isn't part of Plain");
    },
  );

  it('/problems renders the problems page when the field has the code judge', async () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'plain');
    configure([track('plain', { features: ['codeJudge'] })]);
    const harness = await RouterTestingHarness.create('/problems');
    expect(harness.routeNativeElement!.tagName.toLowerCase()).toBe('app-problems');
  });
});
