import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ProgressDto } from '../../core/api.models';
import { DashboardComponent } from './dashboard.component';

const progress: ProgressDto = {
  topics: [
    { topicId: 'a', name: 'Alpha', profileWeight: 3, cardsTotal: 10, cardsReviewed: 4, dueToday: 2, avgSelfScore: null },
    { topicId: 'b', name: 'Beta', profileWeight: 1, cardsTotal: 5, cardsReviewed: 5, dueToday: 7, avgSelfScore: 2.5 },
    { topicId: 'c', name: 'Gamma', profileWeight: 2, cardsTotal: 8, cardsReviewed: 0, dueToday: 8, avgSelfScore: null },
  ],
  problems: [{ section: 'algorithms', solved: 3, total: 12 }],
  streakDays: 6,
};

describe('DashboardComponent', () => {
  it('renders a row per topic (due desc) and the streak', async () => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), { provide: ApiService, useValue: { getProgress: () => of(progress) } }],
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
      providers: [
        provideRouter([]),
        { provide: ApiService, useValue: { getProgress: () => throwError(() => new Error('down')) } },
      ],
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.error')?.textContent).toContain('Could not reach the API');
    expect(el.querySelector('table.topics')).toBeNull();
  });
});
