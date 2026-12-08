import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, startWith, switchMap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CARD_LEVELS, SectionDto } from '../../core/api.models';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { LevelBadgeComponent } from '../../shared/ui/level-badge.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { ProgressRingComponent } from '../../shared/ui/progress-ring.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

type State = { status: 'loading' } | { status: 'ok'; section: SectionDto } | { status: 'missing' } | { status: 'error' };

/** One section: mastery overview, study entry points and its topics. */
@Component({
  selector: 'app-section',
  imports: [
    RouterLink, PageHeaderComponent, IconComponent, BadgeComponent, ProgressBarComponent,
    ProgressRingComponent, SkeletonComponent, EmptyStateComponent, LevelBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state(); as s) {
      @switch (s.status) {
        @case ('loading') {
          <app-skeleton [lines]="5" />
        }
        @case ('missing') {
          <app-empty-state icon="inbox" title="Section not found" message="That section does not exist.">
            <a class="btn" routerLink="/questions">Back to questions</a>
          </app-empty-state>
        }
        @case ('error') {
          <p class="error" role="alert">Could not load this section. Is the backend running on :5080?</p>
        }
        @case ('ok') {
          <a class="back" routerLink="/questions"><app-icon name="arrow-right" class="flip" [size]="14" /> All sections</a>
          <div class="hero">
            <span class="bubble"><app-icon [name]="s.section.icon" [size]="26" /></span>
            <div class="grow">
              <app-page-header [title]="s.section.name" [subtitle]="s.section.description">
                <a class="btn" routerLink="/questions/study" [queryParams]="{ section: s.section.id, mode: 'due' }">Study due in section</a>
                <a class="btn btn-secondary" routerLink="/questions/study" [queryParams]="{ section: s.section.id, mode: 'all' }">Browse section</a>
              </app-page-header>
            </div>
            <app-progress-ring [percent]="s.section.stats.masteryPercent" [size]="72" [tone]="s.section.stats.masteryPercent >= 70 ? 'good' : 'accent'" />
          </div>

          @if (s.section.stats.levels; as mix) {
            <ul class="level-mix" aria-label="Level mix">
              @for (l of levels; track l) {
                @if (mix[l] > 0) {
                  <li>
                    <a routerLink="/questions/study" [queryParams]="{ section: s.section.id, mode: 'all', level: l }">
                      <app-level-badge [level]="l" /> <span class="n">{{ mix[l] }}</span>
                    </a>
                  </li>
                }
              }
            </ul>
          }

          <ul class="topics">
            @for (t of s.section.topics; track t.id) {
              <li class="topic-row" [class.gap]="t.stats.cards === 0">
                <div class="main">
                  <span class="name">{{ t.name }}</span>
                  @if (t.profileWeight === 0) {
                    <app-badge tone="warn">gap</app-badge>
                  } @else {
                    <span class="strength" role="img" [attr.aria-label]="'CV strength ' + t.profileWeight + ' of 3'">
                      @for (n of dots; track n) {
                        <span class="dot" [class.on]="n <= t.profileWeight"></span>
                      }
                    </span>
                  }
                </div>
                @if (t.stats.cards === 0) {
                  <span class="gap-note">No questions yet — gap topic</span>
                } @else {
                  <div class="progress">
                    <app-progress-bar [percent]="(100 * t.stats.reviewed) / t.stats.cards" [label]="t.name + ' reviewed'" />
                    <span class="count">{{ t.stats.reviewed }} / {{ t.stats.cards }}</span>
                  </div>
                  <span class="due" [class.has-due]="t.stats.dueToday > 0">due {{ t.stats.dueToday }}</span>
                  <a class="btn btn-secondary btn-sm study" routerLink="/questions/study"
                     [queryParams]="{ section: s.section.id, topic: t.id, mode: 'due' }">Study</a>
                }
              </li>
            }
          </ul>
        }
      }
    }
  `,
  styles: `
    .back { display: inline-flex; align-items: center; gap: var(--space-1); margin-bottom: var(--space-4); color: var(--text-muted); font-size: var(--text-sm); }
    .back:hover { color: var(--accent); text-decoration: none; }
    .flip { display: inline-flex; transform: rotate(180deg); }
    .hero { display: flex; align-items: flex-start; gap: var(--space-4); }
    .hero .grow { flex: 1; min-width: 0; }
    .bubble { display: grid; place-items: center; flex: none; width: 52px; height: 52px; margin-top: var(--space-1); border-radius: var(--radius-md); color: var(--accent); background: var(--accent-soft); }
    .level-mix { list-style: none; display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); margin: 0 0 var(--space-5); padding: 0; }
    .level-mix a { display: inline-flex; align-items: center; gap: var(--space-1); color: var(--text-muted); font-size: var(--text-sm); font-variant-numeric: tabular-nums; }
    .level-mix a:hover { color: var(--text); text-decoration: none; }
    .topics { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
    .topic-row {
      display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1.6fr) 5rem auto; align-items: center; gap: var(--space-4);
      padding: var(--space-3) var(--space-4); border-radius: var(--radius-md);
      background: var(--surface); border: 1px solid var(--border);
    }
    .topic-row.gap { grid-template-columns: minmax(0, 1.4fr) minmax(0, 3.2fr); }
    .main { display: flex; align-items: center; gap: var(--space-3); min-width: 0; }
    .name { font-weight: 600; overflow-wrap: anywhere; }
    .strength { display: inline-flex; gap: 4px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--surface-2); border: 1px solid var(--border); }
    .dot.on { background: var(--accent); border-color: var(--accent); }
    .progress { display: flex; align-items: center; gap: var(--space-3); }
    .progress app-progress-bar { flex: 1; }
    .count { font-size: var(--text-sm); color: var(--text-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .due { font-size: var(--text-sm); color: var(--text-muted); }
    .due.has-due { color: var(--warn); font-weight: 600; }
    .gap-note { color: var(--text-muted); font-size: var(--text-sm); }
    .error { color: var(--warn); }
    @media (max-width: 720px) {
      .topic-row, .topic-row.gap { grid-template-columns: minmax(0, 1fr) auto; }
      .progress { grid-column: 1 / -1; }
    }
  `,
})
export class SectionComponent {
  private readonly api = inject(ApiService);
  protected readonly dots = [1, 2, 3];
  protected readonly levels = CARD_LEVELS;

  protected readonly state = toSignal(
    inject(ActivatedRoute).paramMap.pipe(
      map(p => p.get('sectionId') ?? ''),
      switchMap(id =>
        this.api.getSection(id).pipe(
          map((section): State => ({ status: 'ok', section })),
          catchError((e: { status?: number }): [State] => [{ status: e?.status === 404 ? 'missing' : 'error' }]),
          startWith<State>({ status: 'loading' }),
        ),
      ),
    ),
    { initialValue: { status: 'loading' } as State },
  );
}
