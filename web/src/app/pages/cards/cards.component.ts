import { Component, HostListener, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CardDto, ReviewGrade } from '../../core/api.models';
import { MarkdownPipe } from '../../shared/markdown.pipe';

type Mode = 'due' | 'all';
const GRADES: ReviewGrade[] = ['Again', 'Hard', 'Good', 'Easy'];

@Component({
  selector: 'app-cards',
  imports: [RouterLink, MarkdownPipe],
  templateUrl: './cards.component.html',
  styleUrl: './cards.component.scss',
})
export class CardsComponent {
  private readonly api = inject(ApiService);

  /** Hide the built-in heading when a host page supplies its own header. */
  readonly showTitle = input(true);

  protected readonly grades = GRADES;
  private readonly topicState = toSignal(
    this.api.getProgress().pipe(
      map(p => p.topics.map(t => ({ id: t.topicId, name: t.name }))),
      catchError(() => of([] as { id: string; name: string }[])),
    ),
  );
  protected readonly topics = computed(() => this.topicState() ?? []);

  protected readonly mode = signal<Mode>('due');
  protected readonly topicId = signal<string>('');
  protected readonly cards = signal<CardDto[]>([]);
  protected readonly index = signal(0);
  protected readonly revealed = signal(false);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly reviewFailed = signal(false);
  protected readonly grading = signal(false);

  protected readonly current = computed<CardDto | undefined>(() => this.cards()[this.index()]);

  private requestSeq = 0;

  constructor() {
    this.load();
  }

  protected topicName(id: string): string {
    return this.topics().find(t => t.id === id)?.name ?? id;
  }

  protected restart(): void {
    this.index.set(0);
    this.revealed.set(false);
  }

  protected setMode(mode: Mode): void {
    if (this.mode() === mode) return;
    this.mode.set(mode);
    this.load();
  }

  protected setTopic(value: string): void {
    this.topicId.set(value);
    this.load();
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
      next: () => {
        this.grading.set(false);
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

  private load(): void {
    const seq = ++this.requestSeq;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.reviewFailed.set(false);
    const topic = this.topicId() || undefined;
    const source = this.mode() === 'due' ? this.api.getDueCards({ topicId: topic }) : this.api.getCards({ topicId: topic });
    source.subscribe({
      next: cards => {
        if (seq !== this.requestSeq) return;
        this.cards.set(cards);
        this.index.set(0);
        this.revealed.set(false);
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.requestSeq) return;
        this.cards.set([]);
        this.loading.set(false);
        this.loadFailed.set(true);
      },
    });
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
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
