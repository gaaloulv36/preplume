import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SectionProgressItemDto } from '../../core/api.models';
import { IconComponent } from '../../shared/ui/icon.component';
import { ProgressRingComponent, RingTone } from '../../shared/ui/progress-ring.component';

/** Readiness card for one question section: icon, name, mastery ring, due and card counts. */
@Component({
  selector: 'app-section-card',
  imports: [RouterLink, IconComponent, ProgressRingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="section-card" [routerLink]="['/questions', section().id]">
      <span class="head">
        <span class="bubble"><app-icon [name]="section().icon" [size]="18" /></span>
        <span class="name">{{ section().name }}</span>
      </span>
      <span class="body">
        <app-progress-ring [percent]="section().stats.masteryPercent" [size]="64" [tone]="tone()" />
        <span class="meta">
          <span class="due" [class.has-due]="section().stats.dueToday > 0">due {{ section().stats.dueToday }}</span>
          <span>{{ section().stats.cards }} cards</span>
        </span>
      </span>
    </a>
  `,
  styles: `
    :host { display: block; }
    .section-card {
      display: flex; flex-direction: column; gap: var(--space-4); height: 100%;
      padding: var(--space-4) var(--space-5); border-radius: var(--radius-lg);
      background: var(--surface); border: 1px solid var(--border); box-shadow: var(--shadow-sm);
      color: var(--text); text-decoration: none;
      transition: transform var(--duration), box-shadow var(--duration), border-color var(--duration);
    }
    .section-card:hover {
      text-decoration: none; transform: translateY(-2px); box-shadow: var(--shadow-md);
      border-color: color-mix(in srgb, var(--accent) 50%, var(--border));
    }
    .section-card:focus-visible { outline: none; box-shadow: var(--focus-ring); }
    .head { display: flex; align-items: center; gap: var(--space-3); min-width: 0; }
    .bubble {
      display: grid; place-items: center; flex: none; width: 36px; height: 36px;
      border-radius: var(--radius-md); color: var(--accent); background: var(--accent-soft);
    }
    .name { font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
    .body { display: flex; align-items: center; gap: var(--space-4); }
    .meta { display: flex; flex-direction: column; gap: var(--space-1); font-size: var(--text-sm); color: var(--text-muted); }
    .due.has-due { color: var(--warn); font-weight: 600; }
  `,
})
export class SectionCardComponent {
  readonly section = input.required<SectionProgressItemDto>();

  /** Ring colour by mastery: warn below 30 %, accent below 70 %, good from 70 %. */
  protected readonly tone = computed<RingTone>(() => {
    const p = this.section().stats.masteryPercent;
    return p >= 70 ? 'good' : p >= 30 ? 'accent' : 'warn';
  });
}
