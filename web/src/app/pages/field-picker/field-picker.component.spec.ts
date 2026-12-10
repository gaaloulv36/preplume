import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { TRACKS } from '../../core/field.fixtures';
import { FIELD_STORAGE_KEY } from '../../core/field.service';
import { FieldPickerComponent } from './field-picker.component';

@Component({ template: 'home' })
class Home {}

async function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'welcome', component: FieldPickerComponent },
        { path: '', component: Home },
      ]),
      { provide: ApiService, useValue: { getTracks: () => of(TRACKS) } },
    ],
  });
  const harness = await RouterTestingHarness.create('/welcome');
  harness.detectChanges();
  await harness.fixture.whenStable();
  harness.detectChanges();
  return { harness, el: harness.routeNativeElement as HTMLElement };
}

describe('FieldPickerComponent', () => {
  beforeEach(() => localStorage.clear());

  it('asks what you are preparing for and shows every field as a card', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')!.textContent).toContain('What are you preparing for?');
    const cards = Array.from(el.querySelectorAll('.field-card'));
    expect(cards.map(c => c.querySelector('.name')!.textContent!.trim())).toEqual(['Software Engineering', 'Mechanical Engineering']);
  });

  it('pre-selects Software and disables coming-soon fields with a badge', async () => {
    const { el } = await setup();
    const [software, mechanical] = Array.from(el.querySelectorAll<HTMLElement>('.field-card'));
    expect(software.getAttribute('aria-checked')).toBe('true');
    expect(mechanical.getAttribute('aria-disabled')).toBe('true');
    expect(mechanical.textContent).toContain('Coming soon');
    mechanical.click();
    expect(software.getAttribute('aria-checked')).toBe('true');
    expect(mechanical.getAttribute('aria-checked')).toBe('false');
  });

  it('Continue stores the choice and goes to the dashboard', async () => {
    const { harness, el } = await setup();
    (el.querySelector('button.continue') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(localStorage.getItem(FIELD_STORAGE_KEY)).toBe('software');
    expect(TestBed.inject(Router).url).toBe('/');
  });
});
