import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly progress = toSignal(inject(ApiService).getProgress());

  protected readonly loaded = computed(() => this.progress() !== undefined);
  protected readonly streak = computed(() => this.progress()?.streakDays ?? 0);
  protected readonly sections = computed(() => this.progress()?.problems ?? []);
  protected readonly topics = computed(() =>
    [...(this.progress()?.topics ?? [])].sort(
      (a, b) => b.dueToday - a.dueToday || a.name.localeCompare(b.name),
    ),
  );
  protected readonly totalDue = computed(() => this.topics().reduce((n, t) => n + t.dueToday, 0));
}
