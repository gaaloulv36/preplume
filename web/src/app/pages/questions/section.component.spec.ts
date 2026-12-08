import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { SectionDto, SectionStatsDto, SectionTopicDto } from '../../core/api.models';
import { SectionComponent } from './section.component';

const stats = (over: Partial<SectionStatsDto> = {}): SectionStatsDto => ({
  cards: 10,
  reviewed: 4,
  mastered: 2,
  dueToday: 3,
  masteryPercent: 20,
  ...over,
});
const topic = (id: string, profileWeight: number, over: Partial<SectionStatsDto> = {}): SectionTopicDto => ({
  id,
  name: `Topic ${id}`,
  profileWeight,
  stats: stats(over),
});
const dotnet: SectionDto = {
  id: 'dotnet',
  name: '.NET',
  icon: 'code-xml',
  description: 'desc',
  topics: [topic('t1', 3, { cards: 8, reviewed: 4, dueToday: 2 }), topic('t2', 0, { cards: 0, reviewed: 0, dueToday: 0 })],
  stats: stats({ masteryPercent: 55 }),
};

function setup(getSection: (id: string) => unknown, sectionId = 'dotnet') {
  TestBed.configureTestingModule({
    imports: [SectionComponent],
    providers: [
      provideRouter([]),
      { provide: ApiService, useValue: { getSection } },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ sectionId })) } },
    ],
  });
  const f = TestBed.createComponent(SectionComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}
const rows = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('.topic-row'));

describe('SectionComponent', () => {
  it('renders header with name, mastery ring and the two study buttons', () => {
    const el = setup(() => of(dotnet));
    expect(el.querySelector('app-page-header h1')!.textContent?.trim()).toBe('.NET');
    expect(el.querySelector('app-progress-ring')!.textContent).toContain('55%');
    const hrefs = Array.from(el.querySelectorAll<HTMLAnchorElement>('app-page-header a')).map(a => [
      a.textContent!.trim(),
      a.getAttribute('href'),
    ]);
    expect(hrefs).toContainEqual(['Study due in section', '/questions/study?section=dotnet&mode=due']);
    expect(hrefs).toContainEqual(['Browse section', '/questions/study?section=dotnet&mode=all']);
  });

  it('renders topic rows with strength dots, due count and a Study link', () => {
    const el = setup(() => of(dotnet));
    const [r1] = rows(el);
    expect(r1.textContent).toContain('Topic t1');
    expect(r1.querySelector('[aria-label="CV strength 3 of 3"]')).toBeTruthy();
    expect(r1.querySelectorAll('.dot.on').length).toBe(3);
    expect(r1.textContent).toContain('4 / 8');
    expect(r1.textContent).toContain('due 2');
    expect(r1.querySelector('a.study')!.getAttribute('href')).toBe(
      '/questions/study?section=dotnet&topic=t1&mode=due',
    );
  });

  it('a topic with 0 cards shows the gap message, a gap badge and no Study button', () => {
    const el = setup(() => of(dotnet));
    const r2 = rows(el)[1];
    expect(r2.textContent).toContain('No questions yet — gap topic');
    expect(r2.textContent).toContain('gap');
    expect(r2.querySelector('a.study')).toBeNull();
    expect(r2.querySelector('[aria-label^="CV strength"]')).toBeNull();
  });

  it('an unknown section shows an empty state linking back', () => {
    const el = setup(() => throwError(() => ({ status: 404 })), 'nope');
    expect(el.querySelector('app-empty-state')).toBeTruthy();
    expect(el.querySelector('app-empty-state a')!.getAttribute('href')).toBe('/questions');
  });

  it('shows the level mix of the section', () => {
    const withMix: SectionDto = {
      ...dotnet,
      stats: stats({ levels: { junior: 2, mid: 5, senior: 2, olympian: 1 } }),
    };
    const el = setup(() => of(withMix));
    const mix = el.querySelector('.level-mix')!;
    expect(mix.getAttribute('aria-label')).toBe('Level mix');
    const items = [...mix.querySelectorAll('li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim());
    expect(items).toEqual(['Junior 2', 'Mid-level 5', 'Senior 2', 'Olympian 1']);
  });

  it('hides levels with no cards from the mix', () => {
    const el = setup(() => of({ ...dotnet, stats: stats({ levels: { junior: 0, mid: 3, senior: 0, olympian: 0 } }) }));
    expect(el.querySelector('.level-mix')!.querySelectorAll('li').length).toBe(1);
  });
});
