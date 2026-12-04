import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of } from 'rxjs';
import { ApiService } from './core/api.service';
import { routes } from './app.routes';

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
