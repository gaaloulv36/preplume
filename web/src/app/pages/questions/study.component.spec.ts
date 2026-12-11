import { FieldService } from '../../core/field.service';
import { fieldStub } from '../../core/field.fixtures';
import { RewardsService } from '../../core/rewards.service';
import { reward, rewardsState } from '../../core/rewards.fixtures';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CardDto, SectionDto } from '../../core/api.models';
import { StudyComponent } from './study.component';

const card = (id: string, q: string): CardDto => ({
  id,
  topicId: 'a',
  kind: 'Concept',
  question: q,
  shortAnswer: `short ${id}`,
  answerMarkdown: `**answer ${id}**`,
  tags: [],
  level: 'mid',
  dueDate: null,
});
const stats = { cards: 1, reviewed: 0, mastered: 0, dueToday: 0, masteryPercent: 0 };
const sections: SectionDto[] = [
  {
    id: 'sec',
    name: 'Section One',
    icon: 'database',
    description: '',
    stats,
    topics: [{ id: 'a', name: 'Alpha', profileWeight: 1, stats }],
  },
];

async function setup(api: Partial<Record<keyof ApiService, unknown>>, url = '/questions/study') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'questions/study', component: StudyComponent }]),
      { provide: ApiService, useValue: { getSections: () => of(sections), getCards: () => of([]), ...api } },
      { provide: FieldService, useValue: fieldStub() },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  return { harness, el: harness.routeNativeElement as HTMLElement };
}
async function settle(h: RouterTestingHarness) {
  for (let i = 0; i < 3; i++) {
    await h.fixture.whenStable();
    h.detectChanges();
  }
}
const click = (el: HTMLElement, sel: string) => (el.querySelector(sel) as HTMLElement).click();

describe('StudyComponent', () => {
  it('shows question, reveals answer on click', async () => {
    const { harness, el } = await setup({ getDueCards: () => of([card('c1', 'What is X?')]) });
    expect(el.textContent).toContain('What is X?');
    expect(el.textContent).toContain('1 / 1');
    expect(el.querySelector('.answer')).toBeNull();
    click(el, 'button.show');
    await settle(harness);
    expect(el.querySelector('.answer strong')?.textContent).toBe('answer c1');
    expect(el.querySelectorAll('button.grade').length).toBe(4);
  });

  it('after reveal shows the "Say this" box first, then the full answer', async () => {
    const { harness, el } = await setup({ getDueCards: () => of([card('c1', 'What is X?')]) });
    expect(el.querySelector('app-say-this')).toBeNull();
    click(el, 'button.show');
    await settle(harness);
    const say = el.querySelector('app-say-this')!;
    expect(say.textContent).toContain('Say this');
    expect(say.textContent).toContain('short c1');
    const label = el.querySelector('.full-label')!;
    expect(label.textContent?.trim()).toBe('Full answer');
    const answer = el.querySelector('.answer')!;
    // Document order: say-this, then the "Full answer" label, then the markdown.
    expect(say.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(label.compareDocumentPosition(answer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('grade button calls reviewCard and advances', async () => {
    const reviewCard = vi.fn(() => of({}));
    const { harness, el } = await setup({ getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]), reviewCard });
    click(el, 'button.show');
    await settle(harness);
    (el.querySelectorAll('button.grade')[2] as HTMLElement).click();
    await settle(harness);
    expect(reviewCard).toHaveBeenCalledWith('c1', 'Good');
    expect(el.textContent).toContain('Q2');
    expect(el.textContent).toContain('2 / 2');
    expect(el.querySelector('.answer')).toBeNull();
  });

  it('keyboard: space reveals, digit grades', async () => {
    const reviewCard = vi.fn(() => of({}));
    const { harness } = await setup({ getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]), reviewCard });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    expect(reviewCard).not.toHaveBeenCalled();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    await settle(harness);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    await settle(harness);
    expect(reviewCard).toHaveBeenCalledWith('c1', 'Again');
  });

  it('keyboard shortcuts are ignored while the level-up dialog is open', async () => {
    const reviewCard = vi.fn(() => of({}));
    const { harness, el } = await setup({
      getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]),
      reviewCard,
      getRewards: () => of(rewardsState()),
    });
    const rewards = TestBed.inject(RewardsService);
    rewards.handle(reward({ leveledUp: true }));
    expect(rewards.levelUp()).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    await settle(harness);
    expect(el.querySelector('.answer')).toBeNull(); // not revealed behind the dialog

    rewards.dismissLevelUp();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    await settle(harness);
    expect(el.querySelector('.answer')).not.toBeNull();

    rewards.handle(reward({ leveledUp: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '1' }));
    await settle(harness);
    expect(reviewCard).not.toHaveBeenCalled();
  });

  it('empty due list shows empty state linking to /job-match', async () => {
    const { el } = await setup({ getDueCards: () => of([]) });
    expect(el.textContent).toContain('Nothing due');
    expect(el.querySelector('a[href="/job-match"]')).toBeTruthy();
    expect(el.querySelector('button.show-all')).toBeTruthy();
  });

  it('unknown section (404) shows Section not found with a link back, not an API error', async () => {
    const { el } = await setup(
      { getDueCards: () => throwError(() => new HttpErrorResponse({ status: 404 })) },
      '/questions/study?section=nope',
    );
    expect(el.textContent).toContain('Section not found');
    expect(el.textContent).not.toContain('Could not reach the API');
    expect(el.querySelector('app-empty-state a[href="/questions"]')).not.toBeNull();
  });

  it('other load failures still show the API error', async () => {
    const { el } = await setup({ getDueCards: () => throwError(() => new HttpErrorResponse({ status: 500 })) });
    expect(el.textContent).toContain('Could not reach the API');
  });

  it('shows inline error and does not advance when review fails', async () => {
    const { harness, el } = await setup({
      getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]),
      reviewCard: () => throwError(() => new Error('x')),
    });
    click(el, 'button.show');
    await settle(harness);
    click(el, 'button.grade');
    await settle(harness);
    expect(el.querySelector('.error')).toBeTruthy();
    expect(el.textContent).toContain('Q1');
  });

  it('browse all mode uses getCards', async () => {
    const getCards = vi.fn(() => of([card('c9', 'Browse Q')]));
    const { harness, el } = await setup({ getDueCards: () => of([]), getCards });
    click(el, 'button.mode-all');
    await settle(harness);
    expect(getCards).toHaveBeenCalled();
    expect(el.textContent).toContain('Browse Q');
  });

  it('mode=all in the URL starts in browse mode', async () => {
    const getCards = vi.fn(() => of([card('c9', 'Browse Q')]));
    const getDueCards = vi.fn(() => of([]));
    const { el } = await setup({ getDueCards, getCards }, '/questions/study?mode=all');
    expect(getDueCards).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Browse Q');
  });

  it('grading the last due card re-fetches and shows the empty state', async () => {
    const getDueCards = vi.fn().mockReturnValueOnce(of([card('c1', 'Q1')])).mockReturnValue(of([]));
    const { harness, el } = await setup({ getDueCards, reviewCard: () => of({}) });
    click(el, 'button.show');
    await settle(harness);
    click(el, 'button.grade');
    await settle(harness);
    expect(getDueCards).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Nothing due');
  });

  it('browse mode shows an end message with start over', async () => {
    const { harness, el } = await setup(
      { getDueCards: () => of([]), getCards: () => of([card('c9', 'Only')]), reviewCard: () => of({}) },
      '/questions/study?mode=all',
    );
    click(el, 'button.show');
    await settle(harness);
    click(el, 'button.grade');
    await settle(harness);
    expect(el.textContent).toContain("You've reached the end");
    click(el, 'button.restart');
    await settle(harness);
    expect(el.textContent).toContain('Only');
  });

  it('shows the topic name', async () => {
    const { el } = await setup({ getDueCards: () => of([card('c1', 'Q1')]) });
    expect(el.querySelector('.meta')?.textContent).toContain('Alpha');
  });

  it('passes section and topic query params to getDueCards', async () => {
    const getDueCards = vi.fn(() => of([card('c1', 'Q1')]));
    await setup({ getDueCards }, '/questions/study?section=sec&topic=a');
    expect(getDueCards).toHaveBeenCalledWith({ track: 'software', sectionId: 'sec', topicId: 'a' });
  });

  it('passes the section to getCards when browsing', async () => {
    const getCards = vi.fn(() => of([card('c1', 'Q1')]));
    await setup({ getDueCards: () => of([]), getCards }, '/questions/study?section=sec&mode=all');
    expect(getCards).toHaveBeenCalledWith({ track: 'software', sectionId: 'sec', topicId: undefined });
  });

  it('shows a breadcrumb Questions > Section > Topic', async () => {
    const { el } = await setup({ getDueCards: () => of([card('c1', 'Q1')]) }, '/questions/study?section=sec&topic=a');
    const crumb = el.querySelector('nav.breadcrumb')!;
    expect(crumb.textContent).toContain('Questions');
    expect(crumb.textContent).toContain('Section One');
    expect(crumb.textContent).toContain('Alpha');
    expect(crumb.querySelector('a[href="/questions/sec"]')).toBeTruthy();
  });

  it('works for the soft section even when it has no listed topics', async () => {
    const getDueCards = vi.fn(() => of([]));
    await setup({ getDueCards }, '/questions/study?section=soft');
    expect(getDueCards).toHaveBeenCalledWith({ track: 'software', sectionId: 'soft', topicId: undefined });
  });

  it('reloads when the query params change', async () => {
    const getDueCards = vi.fn(() => of([card('c1', 'Q1')]));
    const { harness } = await setup({ getDueCards });
    await TestBed.inject(Router).navigateByUrl('/questions/study?section=sec');
    await settle(harness);
    expect(getDueCards).toHaveBeenCalledTimes(2);
    expect(getDueCards).toHaveBeenLastCalledWith({ track: 'software', sectionId: 'sec', topicId: undefined });
  });

  it('passes the review reward to the rewards service after grading', async () => {
    const r = reward({ xpGained: 5 });
    const { harness, el } = await setup({ getDueCards: () => of([card('c1', 'Q1'), card('c2', 'Q2')]), reviewCard: () => of({ reward: r }) });
    const handle = vi.spyOn(TestBed.inject(RewardsService), 'handle').mockImplementation(() => {});
    click(el, 'button.show');
    await settle(harness);
    (el.querySelectorAll('button.grade')[2] as HTMLElement).click();
    await settle(harness);
    expect(handle).toHaveBeenCalledWith(r);
  });

  describe('level filter', () => {
    it('shows the card level as a badge', async () => {
      const { el } = await setup({ getDueCards: () => of([card('c1', 'Q1')]) });
      expect(el.querySelector('.meta app-level-badge')?.textContent?.trim()).toBe('Mid-level');
    });

    it('offers All, Junior, Mid-level, Senior and Olympian; All is active by default', async () => {
      const { el } = await setup({ getDueCards: () => of([]) });
      const chips = [...el.querySelectorAll('.levels button')];
      expect(chips.map((b) => b.textContent?.trim())).toEqual(['All', 'Junior', 'Mid-level', 'Senior', 'Olympian']);
      expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    });

    it('choosing a level sets ?level= in the URL and filters the due queue', async () => {
      const getDueCards = vi.fn(() => of([card('c1', 'Q1')]));
      const { harness, el } = await setup({ getDueCards }, '/questions/study?section=sec&topic=a');
      click(el, '.levels button[data-level="olympian"]');
      await settle(harness);
      expect(TestBed.inject(Router).url).toBe('/questions/study?section=sec&topic=a&level=olympian');
      expect(getDueCards).toHaveBeenLastCalledWith({ track: 'software', sectionId: 'sec', topicId: 'a', level: 'olympian' });
      expect(el.querySelector('.levels button[data-level="olympian"]')?.getAttribute('aria-pressed')).toBe('true');

      click(el, '.levels button[data-level=""]');
      await settle(harness);
      expect(TestBed.inject(Router).url).toBe('/questions/study?section=sec&topic=a');
      expect(getDueCards).toHaveBeenLastCalledWith({ track: 'software', sectionId: 'sec', topicId: 'a', level: undefined });
    });

    it('browse mode respects ?level= too', async () => {
      const getCards = vi.fn(() => of([card('c9', 'Browse Q')]));
      await setup({ getDueCards: () => of([]), getCards }, '/questions/study?mode=all&level=senior');
      expect(getCards).toHaveBeenCalledWith({ track: 'software', sectionId: undefined, topicId: undefined, level: 'senior' });
    });

    it('ignores an unknown ?level=', async () => {
      const getDueCards = vi.fn(() => of([]));
      await setup({ getDueCards }, '/questions/study?level=god');
      expect(getDueCards).toHaveBeenCalledWith({ track: 'software', sectionId: undefined, topicId: undefined, level: undefined });
    });

    it('shows a friendly empty state when nothing matches the level', async () => {
      const { harness, el } = await setup({ getDueCards: () => of([]) }, '/questions/study?section=sec&topic=a&level=olympian');
      expect(el.textContent).toContain('No Olympian cards due in this topic');
      click(el, 'button.all-levels');
      await settle(harness);
      expect(TestBed.inject(Router).url).toBe('/questions/study?section=sec&topic=a');
    });

    it('the due-mode level empty state also offers Browse all cards', async () => {
      const getCards = vi.fn(() => of([card('c9', 'Browse Q')]));
      const { harness, el } = await setup({ getDueCards: () => of([]), getCards }, '/questions/study?section=sec&topic=a&level=olympian');
      click(el, 'button.show-all');
      await settle(harness);
      expect(TestBed.inject(Router).url).toBe('/questions/study?section=sec&topic=a&level=olympian&mode=all');
      expect(getCards).toHaveBeenLastCalledWith({ track: 'software', sectionId: 'sec', topicId: 'a', level: 'olympian' });
    });

    it('the browse-mode level empty state has no Browse all cards button', async () => {
      const { el } = await setup(
        { getDueCards: () => of([]), getCards: () => of([]) },
        '/questions/study?section=sec&mode=all&level=junior',
      );
      expect(el.querySelector('button.all-levels')).not.toBeNull();
      expect(el.querySelector('button.show-all')).toBeNull();
    });

    it('the browse empty state names the level and the section', async () => {
      const { el } = await setup(
        { getDueCards: () => of([]), getCards: () => of([]) },
        '/questions/study?section=sec&mode=all&level=junior',
      );
      expect(el.textContent).toContain('No Junior cards in this section');
    });
  });
});

describe('StudyComponent (fields)', () => {
  async function setupField(field = fieldStub()) {
    const getSections = vi.fn(() => of(sections));
    const getDueCards = vi.fn(() => of([card('c1', 'Q?')]));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'questions/study', component: StudyComponent }]),
        { provide: ApiService, useValue: { getSections, getDueCards, getCards: () => of([]) } },
        { provide: FieldService, useValue: field },
      ],
    });
    const harness = await RouterTestingHarness.create('/questions/study');
    await settle(harness);
    return { harness, field, getSections, getDueCards };
  }

  it('sends the field on sections and cards, and reloads when it changes', async () => {
    const { harness, field, getSections, getDueCards } = await setupField();
    expect(getSections).toHaveBeenLastCalledWith('software');
    expect(getDueCards).toHaveBeenLastCalledWith(expect.objectContaining({ track: 'software' }));
    const calls = getDueCards.mock.calls.length;
    field.switchTo('data');
    await settle(harness);
    expect(getSections).toHaveBeenLastCalledWith('data');
    expect(getDueCards).toHaveBeenLastCalledWith(expect.objectContaining({ track: 'data' }));
    expect(getDueCards.mock.calls.length).toBe(calls + 1);
  });

  it('sends nothing until the tracks load, then loads once for the validated field', async () => {
    const { harness, field, getSections, getDueCards } = await setupField(fieldStub(null));
    expect(getSections).not.toHaveBeenCalled();
    expect(getDueCards).not.toHaveBeenCalled();
    field.switchTo('mechanical');
    await settle(harness);
    expect(getSections.mock.calls).toEqual([['mechanical']]);
    expect(getDueCards).toHaveBeenCalledTimes(1);
    expect(getDueCards).toHaveBeenCalledWith(expect.objectContaining({ track: 'mechanical' }));
  });

  it('drops a late card reply for a previous field', async () => {
    const replies: Record<string, Subject<CardDto[]>> = { a: new Subject(), b: new Subject() };
    const { harness, field, getDueCards } = await setupField(fieldStub(null));
    getDueCards.mockImplementation(((o: { track: string }) => replies[o.track]) as never);
    field.switchTo('a');
    await settle(harness);
    field.switchTo('b');
    await settle(harness);
    replies['b'].next([card('b1', 'Question from B?')]);
    replies['a'].next([card('a1', 'Question from A?')]);
    await settle(harness);
    const el = harness.routeNativeElement!;
    expect(el.textContent).toContain('Question from B?');
    expect(el.textContent).not.toContain('Question from A?');
  });

  it('offers a retry when the tracks fail, and loads once they arrive', async () => {
    const { harness, field, getDueCards } = await setupField(fieldStub(null));
    field.failed.set(true);
    await settle(harness);
    harness.routeNativeElement!.querySelector<HTMLButtonElement>('button.field-retry')!.click();
    expect(field.loadCalls()).toBe(1);
    field.failed.set(false);
    field.switchTo('mechanical');
    await settle(harness);
    expect(getDueCards).toHaveBeenCalledTimes(1);
    expect(harness.routeNativeElement!.querySelector('[role=alert]')).toBeNull();
  });

  it('shows the load error when the tracks cannot be loaded', async () => {
    const { harness, field, getDueCards } = await setupField(fieldStub(null));
    field.failed.set(true);
    await settle(harness);
    expect(getDueCards).not.toHaveBeenCalled();
    expect(harness.routeNativeElement!.querySelector('[role=alert]')).toBeTruthy();
  });
});
