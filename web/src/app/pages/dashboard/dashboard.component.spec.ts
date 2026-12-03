import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ProgressDto, SessionSummaryDto } from '../../core/api.models';
import { DashboardComponent } from './dashboard.component';

const progress: ProgressDto = {
  topics: [
    { topicId: 'a', name: 'Alpha', profileWeight: 3, cardsTotal: 10, cardsReviewed: 4, dueToday: 2, avgSelfScore: null },
    { topicId: 'b', name: 'Beta', profileWeight: 1, cardsTotal: 5, cardsReviewed: 5, dueToday: 7, avgSelfScore: 2.5 },
    { topicId: 'c', name: 'Gamma', profileWeight: 2, cardsTotal: 8, cardsReviewed: 0, dueToday: 8, avgSelfScore: null },
  ],
  problems: [{ section: 'algorithms', solved: 3, total: 12 }],
  streakDays: 6,
  sections: [],
  lessons: { completed: 0, total: 0 },
};

const sessions: SessionSummaryDto[] = Array.from({ length: 12 }, (_, i) => ({
  id: `s${i}`,
  startedUtc: new Date(Date.UTC(2026, 11, 1 + i, 10)).toISOString(),
  endsUtc: new Date(Date.UTC(2026, 11, 1 + i, 11)).toISOString(),
  questionCount: 10,
  answeredCount: i,
  averageScore: i === 0 ? null : 2.5,
}));

const api = (over: object = {}) => ({
  provide: ApiService,
  useValue: { getProgress: () => of(progress), getSessions: () => of(sessions), ...over },
});

describe('DashboardComponent', () => {
  it('renders a row per topic (due desc) and the streak', async () => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), api()],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = el.querySelectorAll('table.topics tbody tr');
    expect(rows.length).toBe(3);
    expect(rows[0].textContent).toContain('Gamma');
    expect(rows[1].textContent).toContain('Beta');
    expect(rows[2].textContent).toContain('Alpha');
    expect(el.querySelector('.streak')?.textContent).toContain('6');
    expect(el.textContent).toContain('3 / 12');
    expect(el.querySelector('a[href="/cards"]')).toBeTruthy();
  });

  it('shows an error message when the API fails', async () => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), api({ getProgress: () => throwError(() => new Error('down')) })],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('Could not reach the API');
    expect(el.querySelector('table.topics')).toBeNull();
  });

  it('shows avg mock score per topic, with a dash when null', async () => {
    TestBed.configureTestingModule({ imports: [DashboardComponent], providers: [provideRouter([]), api()] });
    const fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('table.topics tbody tr');
    expect(rows[0].querySelector('.score')?.textContent?.trim()).toBe('—'); // Gamma
    expect(rows[1].querySelector('.score')?.textContent?.trim()).toBe('2.5'); // Beta
  });

  it('lists the 10 newest sessions linking to /interview/:id', async () => {
    TestBed.configureTestingModule({ imports: [DashboardComponent], providers: [provideRouter([]), api()] });
    const fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = el.querySelectorAll('table.sessions tbody tr');
    expect(rows.length).toBe(10);
    expect(rows[0].querySelector('a')?.getAttribute('href')).toBe('/interview/s11');
    expect(rows[0].textContent).toContain('11 / 10');
    expect(rows[0].textContent).toContain('2.5');
    expect(rows[9].querySelector('a')?.getAttribute('href')).toBe('/interview/s2');
  });

  it('still renders the dashboard when sessions fail to load', async () => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), api({ getSessions: () => throwError(() => new Error('down')) })],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('table.topics')).toBeTruthy();
    expect(el.querySelector('table.sessions')).toBeNull();
  });
});
