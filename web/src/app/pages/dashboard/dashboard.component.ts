import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, DecimalPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  // Error-state pattern for pages: map the request into a state, turn failures into { error: true }.
  private readonly api = inject(ApiService);
  private readonly state = toSignal(
    this.api
      .getProgress()
      .pipe(
        map(data => ({ data, error: false })),
        catchError(() => of({ data: undefined, error: true })),
      ),
  );
  // Recent sessions are secondary: a failure here just hides the list.
  private readonly sessionList = toSignal(this.api.getSessions().pipe(catchError(() => of([]))));
  private readonly progress = computed(() => this.state()?.data);

  protected readonly loaded = computed(() => this.progress() !== undefined);
  protected readonly failed = computed(() => this.state()?.error === true);
  protected readonly streak = computed(() => this.progress()?.streakDays ?? 0);
  protected readonly sections = computed(() => this.progress()?.problems ?? []);
  protected readonly topics = computed(() =>
    [...(this.progress()?.topics ?? [])].sort(
      (a, b) => b.dueToday - a.dueToday || a.name.localeCompare(b.name),
    ),
  );
  protected readonly recentSessions = computed(() =>
    [...(this.sessionList() ?? [])]
      .sort((a, b) => b.startedUtc.localeCompare(a.startedUtc))
      .slice(0, 10),
  );
  protected readonly totalDue = computed(() => this.topics().reduce((n, t) => n + t.dueToday, 0));
}
