import { ChangeDetectionStrategy, Component, HostListener, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { FieldService } from '../../core/field.service';
import { RewardsService } from '../../core/rewards.service';
import { CARD_LEVELS, CardDto, CardLevel, ReviewGrade, SectionDto } from '../../core/api.models';
import { MarkdownPipe } from '../../shared/markdown.pipe';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { LEVEL_LABELS, LevelBadgeComponent } from '../../shared/ui/level-badge.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { SayThisComponent } from '../../shared/ui/say-this.component';
import { FieldRetryComponent } from '../../shared/ui/field-retry.component';
import { SkeletonComponent } from '../../shared/ui/skeleton.component';

type Mode = 'due' | 'all';
const GRADES: ReviewGrade[] = ['Again', 'Hard', 'Good', 'Easy'];
const LEVEL_CHOICES: { value: CardLevel | ''; label: string }[] = [
  { value: '', label: 'All' },
  ...CARD_LEVELS.map(l => ({ value: l, label: LEVEL_LABELS[l] })),
];

function parseLevel(value: string | null): CardLevel | null {
  return CARD_LEVELS.find(l => l === value) ?? null;
}

/**
 * Flashcard study session. Scope comes from the query string: `section`, `topic` and
 * `mode=due|all` (default due) and `level` (any level when absent). Space/Enter reveals, 1-4 grades.
 */
@Component({
  selector: 'app-study',
  imports: [RouterLink, MarkdownPipe, PageHeaderComponent, EmptyStateComponent, SkeletonComponent, BadgeComponent, IconComponent, SayThisComponent, LevelBadgeComponent, FieldRetryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './study.component.html',
  styleUrl: './study.component.scss',
})
export class StudyComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly rewards = inject(RewardsService);
  private readonly field = inject(FieldService);

  protected readonly grades = GRADES;
  protected readonly levelChoices = LEVEL_CHOICES;
  /** The field's sections (for the topic filter); reloaded with the cards when the field changes. */
  private readonly sectionList = signal<SectionDto[]>([]);
  private sectionsSeq = 0;
  /** The field the sections were last loaded for. */
  private sectionsTrack: string | null = null;
  /** The field the cards were last loaded for. */
  private loadedTrack: string | null = null;

  protected readonly mode = signal<Mode>('due');
  protected readonly sectionId = signal('');
  protected readonly topicId = signal('');
  protected readonly level = signal<CardLevel | null>(null);
  protected readonly cards = signal<CardDto[]>([]);
  protected readonly index = signal(0);
  protected readonly revealed = signal(false);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly sectionMissing = signal(false);
  protected readonly reviewFailed = signal(false);
  protected readonly grading = signal(false);

  protected readonly current = computed<CardDto | undefined>(() => this.cards()[this.index()]);
  protected readonly section = computed(() => this.sectionList().find(s => s.id === this.sectionId()));
  /** Topics offered in the filter: the section's own, or every topic when unscoped. */
  protected readonly topics = computed(() => {
    const sec = this.section();
    return (sec ? [sec] : this.sectionList()).flatMap(s => s.topics.map(t => ({ id: t.id, name: t.name })));
  });
  protected readonly topicLabel = computed(() => (this.topicId() ? this.topicName(this.topicId()) : ''));
  protected readonly levelEmptyTitle = computed(() => {
    const level = this.level();
    const label = level ? LEVEL_LABELS[level] : '';
    const scope = this.topicId() ? ' in this topic' : this.sectionId() ? ' in this section' : '';
    return `No ${label} cards${this.mode() === 'due' ? ' due' : ''}${scope}`;
  });

  private requestSeq = 0;

  constructor() {
    // Nothing field-scoped is fetched until the tracks have loaded and validated the field.
    effect(() => {
      const track = this.field.trackId();
      const tracksFailed = this.field.failed();
      untracked(() => {
        if (track === null) {
          if (tracksFailed) {
            this.loading.set(false);
            this.loadFailed.set(true);
          }
          return;
        }
        if (track !== this.sectionsTrack) this.loadSections(track);
        if (track !== this.loadedTrack) this.load();
      });
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const mode: Mode = params.get('mode') === 'all' ? 'all' : 'due';
      const section = params.get('section') ?? '';
      const topic = params.get('topic') ?? '';
      this.mode.set(mode);
      this.sectionId.set(section);
      this.topicId.set(topic);
      this.level.set(parseLevel(params.get('level')));
      this.load();
    });
  }

  protected topicName(id: string): string {
    const all = this.sectionList().flatMap(s => s.topics);
    return all.find(t => t.id === id)?.name ?? id;
  }

  protected restart(): void {
    this.index.set(0);
    this.revealed.set(false);
  }

  protected setMode(mode: Mode): void {
    if (this.mode() === mode) return;
    this.navigate({ mode });
  }

  protected setLevel(value: CardLevel | ''): void {
    if ((this.level() ?? '') === value) return;
    this.navigate({ level: value || null });
  }

  protected setTopic(value: string): void {
    this.navigate({ topic: value || null });
  }

  private navigate(queryParams: Record<string, string | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge' });
  }

  protected reveal(): void {
    if (this.current()) this.revealed.set(true);
  }

  protected grade(grade: ReviewGrade): void {
    const card = this.current();
    if (!card || !this.revealed() || this.grading()) return;
    this.grading.set(true);
    this.reviewFailed.set(false);
    const seq = this.requestSeq;
    this.api.reviewCard(card.id, grade).subscribe({
      next: r => {
        this.grading.set(false);
        this.rewards.handle(r?.reward);
        if (seq === this.requestSeq) this.advance();
      },
      error: () => {
        this.grading.set(false);
        if (seq === this.requestSeq) this.reviewFailed.set(true);
      },
    });
  }

  private advance(): void {
    this.revealed.set(false);
    const next = this.index() + 1;
    if (next < this.cards().length) {
      this.index.set(next);
    } else if (this.mode() === 'due') {
      this.load(); // fetch the next batch of due cards
    } else {
      this.index.set(next); // end of the browse list
    }
  }

  private loadSections(track: string): void {
    const seq = ++this.sectionsSeq;
    this.sectionsTrack = track;
    this.api.getSections(track).subscribe({
      next: sections => {
        if (seq === this.sectionsSeq) this.sectionList.set(sections);
      },
      error: () => {
        if (seq === this.sectionsSeq) this.sectionList.set([]);
      },
    });
  }

  private load(): void {
    const track = this.field.trackId();
    if (track === null) return; // the field effect loads once the tracks are in
    const seq = ++this.requestSeq;
    this.loadedTrack = track;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.sectionMissing.set(false);
    this.reviewFailed.set(false);
    const opts = {
      sectionId: this.sectionId() || undefined,
      topicId: this.topicId() || undefined,
      level: this.level() ?? undefined,
      track,
    };
    const source = this.mode() === 'due' ? this.api.getDueCards(opts) : this.api.getCards(opts);
    source.subscribe({
      next: cards => {
        if (seq !== this.requestSeq) return;
        this.cards.set(cards);
        this.index.set(0);
        this.revealed.set(false);
        this.loading.set(false);
      },
      error: (e: { status?: number }) => {
        if (seq !== this.requestSeq) return;
        this.cards.set([]);
        this.loading.set(false);
        if (e?.status === 404 && this.sectionId()) this.sectionMissing.set(true);
        else this.loadFailed.set(true);
      },
    });
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (this.rewards.levelUp()) return; // the level-up dialog owns the keyboard
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
    if (event.key === ' ' || event.key === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A') return; // let the focused control handle it
      if (this.current() && !this.revealed()) {
        event.preventDefault();
        this.reveal();
      }
    } else if (event.key >= '1' && event.key <= '4') {
      if (this.revealed()) this.grade(GRADES[Number(event.key) - 1]);
    }
  }
}
