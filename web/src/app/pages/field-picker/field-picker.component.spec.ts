import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { TRACKS, track } from '../../core/field.fixtures';
import { FIELD_STORAGE_KEY } from '../../core/field.service';
import { FieldPickerComponent } from './field-picker.component';

@Component({ template: 'home' })
class Home {}

async function setup(getTracks: () => unknown = () => of(TRACKS)) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'welcome', component: FieldPickerComponent },
        { path: '', component: Home },
      ]),
      { provide: ApiService, useValue: { getTracks } },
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
    expect(software.getAttribute('aria-pressed')).toBe('true');
    expect(mechanical.getAttribute('aria-disabled')).toBe('true');
    expect(mechanical.textContent).toContain('Coming soon');
    mechanical.click();
    expect(software.getAttribute('aria-pressed')).toBe('true');
    expect(mechanical.getAttribute('aria-pressed')).toBe('false');
  });

  it('lets every card be picked when no field is coming soon', async () => {
    const ready = ['software', 'mechanical', 'electrical', 'marketing'].map(id => track(id, { cardCount: 72 }));
    const { harness, el } = await setup(() => of(ready));
    const cards = Array.from(el.querySelectorAll<HTMLElement>('.field-card'));
    expect(cards.length).toBe(4);
    expect(el.querySelector('.field-card[aria-disabled], .badge')).toBeNull();
    expect(el.textContent).not.toContain('Coming soon');
    expect(cards.map(c => c.querySelector('.count')!.textContent!.trim())).toEqual(Array(4).fill('72 questions'));
    cards[3].click();
    harness.detectChanges();
    expect(cards[3].getAttribute('aria-pressed')).toBe('true');
    (el.querySelector('button.continue') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(localStorage.getItem(FIELD_STORAGE_KEY)).toBe('marketing');
  });

  it('Continue stores the choice and goes to the dashboard', async () => {
    const { harness, el } = await setup();
    (el.querySelector('button.continue') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(localStorage.getItem(FIELD_STORAGE_KEY)).toBe('software');
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('shows an error with a retry when the fields cannot load', async () => {
    let fail = true;
    const { harness, el } = await setup(() => (fail ? throwError(() => new Error('down')) : of(TRACKS)));
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(el.querySelectorAll('.field-card').length).toBe(0);
    fail = false;
    (el.querySelector('button.retry') as HTMLButtonElement).click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(el.querySelector('[role=alert]')).toBeNull();
    expect(el.querySelectorAll('.field-card').length).toBe(2);
  });
});
