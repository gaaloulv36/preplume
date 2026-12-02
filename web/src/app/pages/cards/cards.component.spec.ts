import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CardDto, ProgressDto } from '../../core/api.models';
import { CardsComponent } from './cards.component';

const card = (id: string, q: string): CardDto => ({
  id,
  topicId: 'a',
  kind: 'Concept',
  question: q,
  answerMarkdown: `**answer ${id}**`,
  tags: [],
  difficulty: 'Medium',
  dueDate: null,
});
const progress = {
  topics: [{ topicId: 'a', name: 'Alpha' }],
  problems: [],
  streakDays: 0,
} as unknown as ProgressDto;

function setup(api: Partial<Record<keyof ApiService, unknown>>) {
  TestBed.configureTestingModule({
    imports: [CardsComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: { getProgress: () => of(progress), getCards: () => of([]), ...api } },
    ],
  });
  const fixture = TestBed.createComponent(CardsComponent);
  return fixture;
}
async function settle(f: { whenStable(): Promise<unknown>; detectChanges(): void }) {
  await f.whenStable();
  f.detectChanges();
}
const click = (el: HTMLElement, sel: string) => (el.querySelector(sel) as HTMLElement).click();

describe('CardsComponent', () => {
  it('shows question, reveals answer on click', async () => {
    const f = setup({ getDueCards: () => of([card('c1', 'What is X?')]) });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).toContain('What is X?');
    expect(el.textContent).toContain('1 / 1');
    expect(el.querySelector('.answer')).toBeNull();
    click(el, 'button.show');
    await settle(f);
    expect(el.querySelector('.answer strong')?.textContent).toBe('answer c1');
    expect(el.querySelectorAll('button.grade').length).toBe(4);
  });

  it('grade button calls reviewCard and advances', async () => {
    const reviewCard = vi.fn(() => of({}));
    const f = setup({ getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]), reviewCard });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    click(el, 'button.show');
    await settle(f);
    (el.querySelectorAll('button.grade')[2] as HTMLElement).click();
    await settle(f);
    expect(reviewCard).toHaveBeenCalledWith('c1', 'Good');
    expect(el.textContent).toContain('Q2');
    expect(el.textContent).toContain('2 / 2');
    expect(el.querySelector('.answer')).toBeNull();
  });

  it('keyboard: space reveals, digit grades', async () => {
    const reviewCard = vi.fn(() => of({}));
    const f = setup({ getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]), reviewCard });
    await settle(f);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    expect(reviewCard).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    await settle(f);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    await settle(f);
    expect(reviewCard).toHaveBeenCalledWith('c1', 'Again');
  });

  it('empty due list shows empty state', async () => {
    const f = setup({ getDueCards: () => of([]) });
    await settle(f);
    expect((f.nativeElement as HTMLElement).textContent).toContain(
      'Nothing due — browse all cards or start a mock interview',
    );
    expect((f.nativeElement as HTMLElement).querySelector('a')?.getAttribute('href')).toBe('/job-match');
  });

  it('shows inline error and does not advance when review fails', async () => {
    const f = setup({
      getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]),
      reviewCard: () => throwError(() => new Error('x')),
    });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    click(el, 'button.show');
    await settle(f);
    click(el, 'button.grade');
    await settle(f);
    expect(el.querySelector('.error')).toBeTruthy();
    expect(el.textContent).toContain('Q1');
  });

  it('browse all mode uses getCards', async () => {
    const getCards = vi.fn(() => of([card('c9', 'Browse Q')]));
    const f = setup({ getDueCards: () => of([]), getCards });
    await settle(f);
    click(f.nativeElement, 'button.mode-all');
    await settle(f);
    expect(getCards).toHaveBeenCalled();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Browse Q');
  });

  it('grading the last due card re-fetches and shows the empty state', async () => {
    const getDueCards = vi.fn().mockReturnValueOnce(of([card('c1', 'Q1')])).mockReturnValue(of([]));
    const f = setup({ getDueCards, reviewCard: () => of({}) });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    click(el, 'button.show');
    await settle(f);
    click(el, 'button.grade');
    await settle(f);
    expect(getDueCards).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Nothing due');
  });

  it('browse mode shows an end message with start over', async () => {
    const f = setup({ getDueCards: () => of([]), getCards: () => of([card('c9', 'Only')]), reviewCard: () => of({}) });
    await settle(f);
    const el = f.nativeElement as HTMLElement;
    click(el, 'button.mode-all');
    await settle(f);
    click(el, 'button.show');
    await settle(f);
    click(el, 'button.grade');
    await settle(f);
    expect(el.textContent).toContain("You've reached the end");
    click(el, 'button.restart');
    await settle(f);
    expect(el.textContent).toContain('Only');
  });

  it('shows the topic name', async () => {
    const f = setup({ getDueCards: () => of([card('c1', 'Q1')]) });
    await settle(f);
    expect((f.nativeElement as HTMLElement).querySelector('.meta')?.textContent).toContain('Alpha');
  });
});
