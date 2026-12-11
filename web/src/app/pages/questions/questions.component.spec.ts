import { FieldService } from '../../core/field.service';
import { fieldStub } from '../../core/field.fixtures';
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
    providers: [provideRouter([]), { provide: ApiService, useValue: { getSections } }, { provide: FieldService, useValue: fieldStub() }],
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
  function setupField(field = fieldStub()) {
    const getSections = vi.fn(() => of([section('dotnet')]));
    TestBed.configureTestingModule({
      imports: [QuestionsComponent],
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { getSections } },
        { provide: FieldService, useValue: field },
      ],
    });
    const f = TestBed.createComponent(QuestionsComponent);
    f.detectChanges();
    return { f, field, getSections };
  }

  it('asks for the current field and refetches when it changes', async () => {
    const { f, field, getSections } = setupField();
    await f.whenStable();
    expect(getSections).toHaveBeenLastCalledWith('software');
    field.switchTo('data');
    f.detectChanges();
    await f.whenStable();
    expect(getSections).toHaveBeenLastCalledWith('data');
    expect(getSections).toHaveBeenCalledTimes(2);
  });

  it('sends nothing until the tracks load, then asks once for the validated field', async () => {
    const { f, field, getSections } = setupField(fieldStub(null));
    await f.whenStable();
    f.detectChanges();
    expect(getSections).not.toHaveBeenCalled();
    expect((f.nativeElement as HTMLElement).querySelector('app-skeleton')).toBeTruthy();
    field.switchTo('mechanical');
    f.detectChanges();
    await f.whenStable();
    expect(getSections).toHaveBeenCalledTimes(1);
    expect(getSections).toHaveBeenCalledWith('mechanical');
  });

  it('offers a retry when the tracks fail, and loads once they arrive', async () => {
    const { f, field, getSections } = setupField(fieldStub(null));
    field.failed.set(true);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.field-retry')!.click();
    expect(field.loadCalls()).toBe(1);
    field.failed.set(false);
    field.switchTo('mechanical');
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(getSections.mock.calls).toEqual([['mechanical']]);
    expect((f.nativeElement as HTMLElement).querySelector('[role=alert]')).toBeNull();
  });

  it('shows the error state when the tracks cannot be loaded', async () => {
    const { f, field, getSections } = setupField(fieldStub(null));
    field.failed.set(true);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect(getSections).not.toHaveBeenCalled();
    expect((f.nativeElement as HTMLElement).querySelector('[role=alert]')).toBeTruthy();
  });
});
