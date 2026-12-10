import { signal } from '@angular/core';
import { FieldService } from '../../core/field.service';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { SectionDto, SectionStatsDto } from '../../core/api.models';
import { QuestionsComponent } from './questions.component';

const stats = (over: Partial<SectionStatsDto> = {}): SectionStatsDto => ({
  cards: 10,
  reviewed: 4,
  mastered: 2,
  dueToday: 3,
  masteryPercent: 20,
  ...over,
});
const section = (id: string, over: Partial<SectionDto> = {}): SectionDto => ({
  id,
  name: `Name ${id}`,
  icon: 'database',
  description: `About ${id}`,
  topics: [],
  stats: stats(),
  ...over,
});

function setup(getSections: () => unknown) {
  TestBed.configureTestingModule({
    imports: [QuestionsComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: { getSections } }],
  });
  const f = TestBed.createComponent(QuestionsComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('QuestionsComponent (section grid)', () => {
  it('renders one card per technical section (no soft) in API order, linking to /questions/:id', () => {
    const el = setup(() => of([section('dotnet'), section('soft'), section('backend')]));
    const cards = Array.from(el.querySelectorAll<HTMLAnchorElement>('a.section-tile'));
    expect(cards.map(c => c.getAttribute('href'))).toEqual(['/questions/dotnet', '/questions/backend']);
    expect(el.querySelector('app-page-header h1')!.textContent?.trim()).toBe('Questions');
  });

  it('shows name, description, question count, due badge and mastery bar', () => {
    const el = setup(() => of([section('dotnet', { stats: stats({ cards: 12, dueToday: 5, masteryPercent: 40 }) })]));
    const card = el.querySelector('a.section-tile')!;
    expect(card.textContent).toContain('Name dotnet');
    expect(card.textContent).toContain('About dotnet');
    expect(card.textContent).toContain('12 questions');
    expect(card.textContent).toContain('due 5');
    expect(card.querySelector('[role=progressbar]')!.getAttribute('aria-valuenow')).toBe('40');
  });

  it('has a "Study all due" button linking to the due study session', () => {
    const el = setup(() => of([section('dotnet')]));
    const link = Array.from(el.querySelectorAll<HTMLAnchorElement>('app-page-header a')).find(a =>
      a.textContent!.includes('Study all due'),
    )!;
    expect(link.getAttribute('href')).toBe('/questions/study?mode=due');
  });

  it('shows an error when sections cannot be loaded', () => {
    const el = setup(() => throwError(() => new Error('down')));
    expect(el.querySelector('[role=alert]')).toBeTruthy();
    expect(el.querySelectorAll('a.section-tile').length).toBe(0);
  });
});

describe('QuestionsComponent (fields)', () => {
  it('asks for the current field and refetches when it changes', async () => {
    const trackId = signal<string | undefined>('software');
    const getSections = vi.fn(() => of([section('dotnet')]));
    TestBed.configureTestingModule({
      imports: [QuestionsComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { getSections } },
        { provide: FieldService, useValue: { trackId } },
      ],
    });
    const f = TestBed.createComponent(QuestionsComponent);
    f.detectChanges();
    await f.whenStable();
    expect(getSections).toHaveBeenLastCalledWith('software');
    trackId.set('data');
    f.detectChanges();
    await f.whenStable();
    expect(getSections).toHaveBeenLastCalledWith('data');
    expect(getSections).toHaveBeenCalledTimes(2);
  });
});
