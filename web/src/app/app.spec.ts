import { TestBed } from '@angular/core/testing';
import { ApplicationRef, Component } from '@angular/core';
import { QuestionsComponent } from './pages/questions/questions.component';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { ApiService } from './core/api.service';
import { rewardsState } from './core/rewards.fixtures';
import { TRACKS, track } from './core/field.fixtures';
import { CODE_JUDGE, FIELD_STORAGE_KEY } from './core/field.service';

@Component({ template: '' })
class Stub {}

/** The shell loads the rewards once at start for the sidebar rank chip. */
const rewardsApi = { provide: ApiService, useValue: { getRewards: () => of(rewardsState()), getTracks: () => of(TRACKS) } };

const q = (root: unknown, sel: string) => Array.from((root as HTMLElement).querySelectorAll(sel)) as HTMLElement[];

describe('App shell', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [rewardsApi] }));
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
    delete document.documentElement.dataset['theme'];
  });

  it('renders the nine sidebar links with their destinations', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = q(fixture.nativeElement, 'aside nav a');
    expect(links.map(a => a.getAttribute('title'))).toEqual([
      'Dashboard', 'Questions', 'Soft Skills', 'Ranks', 'Algorithms', '.NET Internals', 'IL Explorer', 'Job Match', 'Mock Interviews',
    ]);
    expect(links.map(a => a.getAttribute('href'))).toEqual([
      '/', '/questions', '/soft-skills', '/ranks', '/problems?section=algorithms', '/problems?section=dotnet-internals',
      '/il', '/job-match', '/interviews',
    ]);
    // every link carries an icon and a visible label
    expect(links.every(a => a.querySelector('app-icon') && a.querySelector('.label'))).toBe(true);
  });

  it('marks only the link matching the section query param as active', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'problems', component: Stub }, { path: '', component: Stub }])],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/problems?section=dotnet-internals');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const active = q(fixture.nativeElement, 'aside nav a.active').map(a => a.getAttribute('title'));
    expect(active).toEqual(['.NET Internals']);
  });

  it('highlights Mock Interviews on a single interview page', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: 'interview/:id', component: Stub }, { path: 'interviews', component: Stub }])],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/interview/abc');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q(fixture.nativeElement, 'aside nav a.active').map(a => a.getAttribute('title'))).toEqual(['Mock Interviews']);
  });

  it('shows the current rank as a chip in the sidebar footer, linking to /ranks', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    const chip = (fixture.nativeElement as HTMLElement).querySelector('aside .sidebar-footer a.rank-chip') as HTMLAnchorElement;
    expect(chip.getAttribute('href')).toBe('/ranks');
    expect(chip.querySelector('app-rank-emblem')).not.toBeNull();
    expect(chip.querySelector('.label')?.textContent).toContain('Hero');
    expect(chip.getAttribute('title')).toContain('Hero');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-xp-toast')).not.toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-level-up-dialog')).not.toBeNull();
  });

  it('formats the sidebar chip XP with thousands separators', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: ApiService, useValue: { getRewards: () => of(rewardsState({ totalXp: 12345 })), getTracks: () => of(TRACKS) } }],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    const chip = (fixture.nativeElement as HTMLElement).querySelector('a.rank-chip') as HTMLElement;
    expect(chip.querySelector('.chip-xp')?.textContent?.trim()).toBe('12,345 XP');
    expect(chip.getAttribute('title')).toContain('12,345 XP');
  });

  it('the sidebar theme toggle flips data-theme on <html>', async () => {
    TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    const toggle = (fixture.nativeElement as HTMLElement).querySelector('aside .theme-toggle') as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['theme']).toBe('light');
    toggle.click();
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});

describe('App shell — fields', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(FIELD_STORAGE_KEY, 'plain');
  });

  async function create(tracks = [track('plain', { name: 'Plain Field' })], url = '/') {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([{ path: '', component: Stub }, { path: 'welcome', component: Stub }]),
        { provide: ApiService, useValue: { getRewards: () => of(rewardsState()), getTracks: () => of(tracks) } },
      ],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('puts the field switcher under the brand', async () => {
    const el = await create();
    const switcher = el.querySelector('aside app-field-switcher');
    expect(switcher).not.toBeNull();
    expect(switcher!.previousElementSibling!.classList).toContain('brand');
    expect(switcher!.textContent).toContain('Plain Field');
  });

  it('hides Algorithms, .NET Internals and IL Explorer when the field lacks the features', async () => {
    const el = await create();
    const titles = q(el, 'aside nav a').map(a => a.getAttribute('title'));
    expect(titles).toEqual(['Dashboard', 'Questions', 'Soft Skills', 'Ranks', 'Job Match', 'Mock Interviews']);
    expect(q(el, 'aside .group-heading').map(h => h.textContent!.trim())).not.toContain('Practice');
  });

  it('shows only the problem links when the field has the code judge but not the IL explorer', async () => {
    const el = await create([track('plain', { features: [CODE_JUDGE] })]);
    const titles = q(el, 'aside nav a').map(a => a.getAttribute('title'));
    expect(titles).toContain('Algorithms');
    expect(titles).toContain('.NET Internals');
    expect(titles).not.toContain('IL Explorer');
  });

  it('Escape inside the field menu closes the menu but keeps the phone drawer open', async () => {
    const el = await create([track('plain', { name: 'Plain Field' }), track('other')]);
    (el.querySelector('.topbar button.menu-button') as HTMLButtonElement).click();
    TestBed.inject(ApplicationRef).tick();
    (el.querySelector('app-field-switcher button.trigger') as HTMLButtonElement).click();
    TestBed.inject(ApplicationRef).tick();
    const item = el.querySelector('[role=menu] [role=menuitemradio]') as HTMLElement;
    item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    TestBed.inject(ApplicationRef).tick();
    expect(el.querySelector('[role=menu]')).toBeNull();
    expect((el.querySelector('aside.sidebar') as HTMLElement).classList.contains('open')).toBe(true);
  });

  it('switching field from the sidebar refetches the open page with the new track', async () => {
    const getSections = vi.fn(() => of([]));
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([{ path: 'questions', component: QuestionsComponent }]),
        {
          provide: ApiService,
          useValue: { getRewards: () => of(rewardsState()), getTracks: () => of([track('plain'), track('other', { name: 'Other' })]), getSections },
        },
      ],
    });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/questions');
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(getSections).toHaveBeenLastCalledWith('plain');
    (el.querySelector('app-field-switcher button.trigger') as HTMLButtonElement).click();
    fixture.detectChanges();
    (el.querySelectorAll('[role=menuitemradio]')[1] as HTMLElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getSections).toHaveBeenLastCalledWith('other');
    expect(TestBed.inject(Router).url).toBe('/questions');
  });

  it('renders the picker full screen, without the sidebar, on /welcome', async () => {
    const el = await create(undefined, '/welcome');
    expect(el.querySelector('aside.sidebar')).toBeNull();
    expect(el.querySelector('.topbar')).toBeNull();
    expect(el.querySelector('router-outlet')).not.toBeNull();
  });
});

describe('App routes', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
  });

  it('redirects /cards to /questions, preserving query params', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: ApiService,
          useValue: {
            getProgress: () => of({ topics: [], problems: [], streakDays: 0, sections: [], lessons: { completed: 0, total: 0 } }),
            getDueCards: () => of([]),
            getCards: () => of([]),
            getSessions: () => of([]),
          },
        },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/cards?foo=a');
    expect(router.url).toBe('/questions?foo=a');
  });

  it('registers the new destinations', () => {
    const paths = routes.flatMap(r => [r.path, ...(r.children ?? []).map(c => c.path)]);
    for (const p of ['questions', 'questions/:sectionId', 'soft-skills', 'soft-skills/:lessonId', 'interviews', 'ranks']) {
      expect(paths).toContain(p);
    }
  });
});

describe('App shell — phone navigation drawer', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [rewardsApi] }));
  beforeEach(() => localStorage.setItem(FIELD_STORAGE_KEY, 'software'));

  async function create() {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{ path: '', component: Stub }, { path: 'ranks', component: Stub }])],
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('has a top bar with a menu button that opens and closes the sidebar drawer', async () => {
    const fixture = await create();
    const el: HTMLElement = fixture.nativeElement;
    const button = el.querySelector('.topbar button.menu-button') as HTMLButtonElement;
    const sidebar = el.querySelector('aside.sidebar') as HTMLElement;
    expect(button).toBeTruthy();
    expect(button.getAttribute('aria-controls')).toBe(sidebar.id);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar.classList.contains('open')).toBe(false);

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(sidebar.classList.contains('open')).toBe(true);
    expect(el.querySelector('.drawer-backdrop')).toBeTruthy();

    button.click();
    fixture.detectChanges();
    expect(sidebar.classList.contains('open')).toBe(false);
    expect(el.querySelector('.drawer-backdrop')).toBeNull();
  });

  it('closes the drawer after navigating', async () => {
    const fixture = await create();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('.topbar button.menu-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/ranks');
    await fixture.whenStable();
    fixture.detectChanges();
    expect((el.querySelector('aside.sidebar') as HTMLElement).classList.contains('open')).toBe(false);
  });

  it('closes the drawer on Escape and on backdrop click', async () => {
    const fixture = await create();
    const el: HTMLElement = fixture.nativeElement;
    const button = el.querySelector('.topbar button.menu-button') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect((el.querySelector('aside.sidebar') as HTMLElement).classList.contains('open')).toBe(false);

    button.click();
    fixture.detectChanges();
    (el.querySelector('.drawer-backdrop') as HTMLElement).click();
    fixture.detectChanges();
    expect((el.querySelector('aside.sidebar') as HTMLElement).classList.contains('open')).toBe(false);
  });
});
