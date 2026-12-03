import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { SessionSummaryDto } from '../../core/api.models';
import { InterviewsComponent } from './interviews.component';

const session = (id: string, startedUtc: string, over: Partial<SessionSummaryDto> = {}): SessionSummaryDto => ({
  id,
  startedUtc,
  endsUtc: startedUtc,
  questionCount: 5,
  answeredCount: 3,
  averageScore: 2.5,
  ...over,
});

function setup(getSessions: () => unknown) {
  TestBed.configureTestingModule({
    imports: [InterviewsComponent],
    providers: [provideRouter([]), { provide: ApiService, useValue: { getSessions } }],
  });
  const f = TestBed.createComponent(InterviewsComponent);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('InterviewsComponent', () => {
  it('lists sessions newest first, each linking to /interview/:id', () => {
    const el = setup(() =>
      of([
        session('old', '2026-01-01T10:00:00Z'),
        session('new', '2026-03-01T10:00:00Z'),
        session('mid', '2026-02-01T10:00:00Z', { averageScore: null }),
      ]),
    );
    const links = Array.from(el.querySelectorAll('a.session')).map(a => a.getAttribute('href'));
    expect(links).toEqual(['/interview/new', '/interview/mid', '/interview/old']);
    expect(el.querySelector('app-page-header h1')!.textContent?.trim()).toBe('Mock interviews');
  });

  it('shows an empty state with a call to action when there are no sessions', () => {
    const el = setup(() => of([]));
    expect(el.querySelector('app-empty-state')).toBeTruthy();
    expect(el.querySelector('app-empty-state a[href="/job-match"]')).toBeTruthy();
    expect(el.querySelector('a.session')).toBeNull();
  });

  it('shows an error when the API fails', () => {
    const el = setup(() => throwError(() => new Error('down')));
    expect(el.querySelector('[role="alert"]')).toBeTruthy();
  });
});
