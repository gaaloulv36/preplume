import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { SectionDto } from '../../core/api.models';
import { FieldService } from '../../core/field.service';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { FieldRetryComponent } from '../../shared/ui/field-retry.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

type GridState = { status: 'ok'; sections: SectionDto[] } | { status: 'error' };

/** Question bank landing page: one card per technical section. */
@Component({
  selector: 'app-questions',
  imports: [RouterLink, PageHeaderComponent, IconComponent, BadgeComponent, ProgressBarComponent, SkeletonComponent, EmptyStateComponent, FieldRetryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Questions" subtitle="Pick a section, then study the topics where you are weakest.">
      <a class="btn" routerLink="/questions/study" [queryParams]="{ mode: 'due' }">
        <app-icon name="play" [size]="16" /> Study all due
      </a>
    </app-page-header>

    @if (state(); as s) {
      @if (s.status === 'error') {
        <p class="error" role="alert">Could not load the question bank. Is the backend running on :5080?</p>
        <app-field-retry />
      } @else if (s.sections.length === 0) {
        <app-empty-state icon="inbox" title="No sections yet" message="Questions will appear here once content is loaded." />
      } @else {
        <ul class="grid">
          @for (sec of s.sections; track sec.id) {
            <li>
              <a class="section-tile" [routerLink]="['/questions', sec.id]">
                <span class="head">
                  <span class="bubble"><app-icon [name]="sec.icon" [size]="20" /></span>
                  <span class="name">{{ sec.name }}</span>
                </span>
                <span class="desc">{{ sec.description }}</span>
                <span class="meta">
                  <span>{{ sec.stats.cards }} questions</span>
                  @if (sec.stats.dueToday > 0) {
                    <app-badge tone="warn">due {{ sec.stats.dueToday }}</app-badge>
                  } @else {
                    <app-badge>due 0</app-badge>
                  }
                </span>
                <app-progress-bar
                  [percent]="sec.stats.masteryPercent"
                  [tone]="sec.stats.masteryPercent >= 70 ? 'good' : 'accent'"
                  [label]="sec.name + ' mastery'"
                />
              </a>
            </li>
          }
        </ul>
      }
    } @else {
      <div class="grid">
        @for (i of [1, 2, 3, 4, 5, 6]; track i) {
          <div class="section-tile"><app-skeleton [lines]="3" /></div>
        }
      </div>
    }
  `,
  styles: `
    .grid { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr)); }
    li { display: flex; }
    .section-tile {
      display: flex; flex-direction: column; gap: var(--space-3); width: 100%;
      padding: var(--space-5); border-radius: var(--radius-lg);
      background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-sm);
      color: var(--text); text-decoration: none;
      transition: transform var(--duration), box-shadow var(--duration), border-color var(--duration);
    }
    a.section-tile:hover {
      text-decoration: none; transform: translateY(-2px); box-shadow: var(--shadow-md);
      border-color: color-mix(in srgb, var(--accent) 50%, var(--border));
    }
    a.section-tile:focus-visible { outline: none; box-shadow: var(--focus-ring); }
    .head { display: flex; align-items: center; gap: var(--space-3); }
    .bubble { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: var(--radius-md); color: var(--accent); background: var(--accent-soft); }
    .name { font-weight: 600; font-size: var(--text-lg); line-height: 1.25; }
    .desc { color: var(--text-muted); font-size: var(--text-sm); flex: 1; }
    .meta { display: flex; align-items: center; justify-content: space-between; font-size: var(--text-sm); color: var(--text-muted); }
    .error { color: var(--warn); }
  `,
})
export class QuestionsComponent {
  private readonly api = inject(ApiService);
  private readonly field = inject(FieldService);

  /** undefined while loading. The field's sections; loaded once the field is known, reloaded when it changes. */
  protected readonly state = signal<GridState | undefined>(undefined);
  private loadedTrack: string | null = null;
  private requestSeq = 0;

  constructor() {
    effect(() => {
      const track = this.field.trackId();
      const tracksFailed = this.field.failed();
      untracked(() => {
        if (track === null) {
          if (tracksFailed) this.state.set({ status: 'error' });
        } else if (track !== this.loadedTrack) {
          this.load(track);
        }
      });
    });
  }

  private load(track: string): void {
    const seq = ++this.requestSeq;
    this.loadedTrack = track;
    this.state.set(undefined);
    this.api.getSections(track).subscribe({
      next: sections => {
        if (seq === this.requestSeq) this.state.set({ status: 'ok', sections: sections.filter(s => s.id !== 'soft') });
      },
      error: () => {
        if (seq === this.requestSeq) this.state.set({ status: 'error' });
      },
    });
  }
}
