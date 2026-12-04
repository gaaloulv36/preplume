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
  it('/cards redirects to /questions keeping query params', async () => {
    expect(await go('/cards?topic=x')).toBe('/questions?topic=x');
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
