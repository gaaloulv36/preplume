import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { SessionSummaryDto } from '../../core/api.models';
import { BadgeComponent, BadgeTone } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

/** Mock interview history, newest first. */
@Component({
  selector: 'app-interviews',
  imports: [
    RouterLink, DatePipe, DecimalPipe, PageHeaderComponent, EmptyStateComponent, SkeletonComponent,
    ProgressBarComponent, BadgeComponent, IconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Mock interviews" subtitle="Every timed session you have run, with how far you got and how you rated yourself.">
      <a class="btn" routerLink="/job-match"><app-icon name="play" [size]="16" /> New interview</a>
    </app-page-header>

    @if (state() === undefined) {
      <div class="card"><app-skeleton [lines]="4" /></div>
    } @else if (state()!.error) {
      <p class="error" role="alert">Could not load your interviews. Is the backend running on :5080?</p>
    } @else if (sessions().length === 0) {
      <app-empty-state icon="mic" title="No mock interviews yet"
        message="Paste a job description to get a tailored, timed interview drawn from your weakest topics.">
        <a class="btn" routerLink="/job-match">Start from a job description</a>
      </app-empty-state>
    } @else {
      <ul class="list">
        @for (s of sessions(); track s.id) {
          <li>
            <a class="session" [routerLink]="['/interview', s.id]">
              <span class="bubble"><app-icon name="mic" [size]="18" /></span>
              <span class="when">
                <span class="date">{{ s.startedUtc | date: 'EEE d MMM y' }}</span>
                <span class="time">{{ s.startedUtc | date: 'shortTime' }} · {{ minutes(s) }} min</span>
              </span>
              <span class="answered">
                <span class="count">{{ s.answeredCount }} / {{ s.questionCount }} answered</span>
                <app-progress-bar [percent]="answeredPercent(s)" [label]="'Answered ' + s.answeredCount + ' of ' + s.questionCount" />
              </span>
              <app-badge class="score" [tone]="scoreTone(s.averageScore)">
                {{ s.averageScore === null ? 'Not scored' : (s.averageScore | number: '1.1-1') + ' / 4' }}
              </app-badge>
              <app-icon class="chevron" name="chevron-right" [size]="18" />
            </a>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
    .session {
      display: grid; grid-template-columns: auto minmax(9rem, 1fr) minmax(8rem, 14rem) auto auto;
      align-items: center; gap: var(--space-4); padding: var(--space-4) var(--space-5);
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg);
      color: var(--text); text-decoration: none; box-shadow: var(--shadow-sm);
      transition: border-color var(--duration), transform var(--duration), box-shadow var(--duration);
    }
    .session:hover { border-color: color-mix(in srgb, var(--accent) 50%, var(--border)); box-shadow: var(--shadow-md); transform: translateY(-1px); text-decoration: none; }
    .bubble { display: grid; place-items: center; width: 36px; height: 36px; border-radius: var(--radius-md); color: var(--accent); background: var(--accent-soft); }
    .when, .answered { display: flex; flex-direction: column; gap: var(--space-1); min-width: 0; }
    .date { font-weight: 600; }
    .time, .count { color: var(--text-muted); font-size: var(--text-sm); }
    .chevron { color: var(--text-muted); }
    .error { color: var(--bad); }
    @media (max-width: 700px) {
      .session { grid-template-columns: auto minmax(0, 1fr) auto; }
      .answered, .chevron { display: none; }
    }
  `,
})
export class InterviewsComponent {
  private readonly api = inject(ApiService);

  protected readonly state = toSignal(
    this.api.getSessions().pipe(
      map(data => ({ data, error: false })),
      catchError(() => of({ data: [] as SessionSummaryDto[], error: true })),
    ),
  );

  protected readonly sessions = computed(() =>
    [...(this.state()?.data ?? [])].sort((a, b) => b.startedUtc.localeCompare(a.startedUtc)),
  );

  protected minutes(s: SessionSummaryDto): number {
    return Math.max(0, Math.round((Date.parse(s.endsUtc) - Date.parse(s.startedUtc)) / 60000));
  }

  protected answeredPercent(s: SessionSummaryDto): number {
    return s.questionCount === 0 ? 0 : (100 * s.answeredCount) / s.questionCount;
  }

  protected scoreTone(score: number | null): BadgeTone {
    if (score === null) return 'default';
    if (score >= 3) return 'good';
    if (score >= 2) return 'accent';
    return 'warn';
  }
}
