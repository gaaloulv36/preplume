import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { signal } from '@angular/core';
import { FieldService } from '../../core/field.service';
import { track } from '../../core/field.fixtures';
import { NotInFieldComponent } from './not-in-field.component';

async function render(url: string) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'problems', component: NotInFieldComponent, data: { feature: 'Algorithms' } },
        { path: 'il', component: NotInFieldComponent, data: { feature: 'IL Explorer' } },
      ]),
      { provide: FieldService, useValue: { current: signal(track('marketing', { name: 'Marketing' })) } },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  return harness.routeNativeElement as HTMLElement;
}

describe('NotInFieldComponent', () => {
  it('says the feature is not part of the field and links to the dashboard', async () => {
    const el = await render('/il');
    expect(el.textContent).toContain("IL Explorer isn't part of Marketing");
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/');
  });

  it('names .NET Internals for that problem section', async () => {
    const el = await render('/problems?section=dotnet-internals');
    expect(el.textContent).toContain(".NET Internals isn't part of Marketing");
  });
});
