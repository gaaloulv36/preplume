import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable, catchError, from, switchMap, throwError, of } from 'rxjs';
import {
  CardDto,
  CardKind,
  ProgressDto,
  ReviewGrade,
  SectionDto,
  SectionStatsDto,
  SessionDetailDto,
  SessionQuestionDto,
  CARD_LEVELS,
  CardLevel,
  LessonSummaryDto,
  ProblemSummary,
  RankDto,
  RecentXpDto,
  RewardDto,
  RewardsDto,
  Track,
  TrackStatus,
  VisibleTest,
  CORE_TRACK,
} from '../core/api.models';
import { DemoStore, StoredSession, StoredXp } from './demo-store';
import { computeStats, localToday } from './logic/card-stats';
import { matchJob, Topic } from './logic/job-matcher';
import { evaluateRank } from './logic/rank-ladder';
import { pickCardsAtLevel } from './logic/session-planner';
import { addDays, applySm2, newState } from './logic/sm2';
import * as xpRules from './logic/xp-rules';

export interface CatalogSection {
  id: string;
  name: string;
  icon: string;
  description: string;
  /** A track id from `tracks`, or 'core' (shown in every field). */
  track: string;
}

/** A field as exported from content/tracks.json (no counts). */
export interface CatalogTrack {
  id: string;
  name: string;
  icon: string;
  accent: string;
  description: string;
  features: string[];
  status: TrackStatus;
}

export interface CatalogLesson {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  order: number;
  relatedTopicIds: string[];
  markdown: string;
}

export interface CatalogProblem extends ProblemSummary {
  descriptionMarkdown: string;
  starterCode: string;
  methodName: string;
  visibleTests: VisibleTest[];
}

export interface DemoCatalog {
  /** The fields in file order (content/tracks.json). */
  tracks: CatalogTrack[];
  sections: CatalogSection[];
  topics: Topic[];
  cards: CardDto[];
  lessons: CatalogLesson[];
  problems: CatalogProblem[];
  /** The rank ladder ascending by minXp (content/ranks.json). */
  ranks: RankDto[];
}

/** Loads the bundled catalog. The URL is relative so it resolves against the document base (/preplume/). */
export const DEMO_CATALOG_LOADER = new InjectionToken<() => Promise<DemoCatalog>>('DEMO_CATALOG_LOADER', {
  providedIn: 'root',
  factory: () => async () => {
    const res = await fetch('demo-data/catalog.json');
    if (!res.ok) throw new Error(`Could not load the demo catalog (${res.status}).`);
    return (await res.json()) as DemoCatalog;
  },
});

@Injectable({ providedIn: 'root' })
export class DemoCatalogService {
  private readonly loader = inject(DEMO_CATALOG_LOADER);
  private promise?: Promise<DemoCatalog>;

  load(): Promise<DemoCatalog> {
    this.promise ??= this.loader().catch((e) => {
      this.promise = undefined; // allow a retry
      throw e;
    });
    return this.promise;
  }
}

const NOTICE_SUBMIT =
  "The code judge runs only in the full Preplume app (dotnet run). This public demo can't execute C#.";
const NOTICE_IL = 'IL Explorer needs the full Preplume app — not available in the demo.';

const GRADES: ReviewGrade[] = ['Again', 'Hard', 'Good', 'Easy'];
const KINDS: CardKind[] = ['Technical', 'Concept', 'Behavioral'];
const MASTERED_INTERVAL_DAYS = 6;
const BACKFILL_PREFIX = 'backfill:';
const RECENT_COUNT = 10;
const KIND_ERROR = 'kind must be one of: Technical, Concept, Behavioral.';
const LEVEL_ERROR = 'level must be one of: junior, mid, senior, olympian.';

/** Mirrors CardEndpoints.TryParseLevel: absent is any level; a level name (any case) or invalid. */
function parseLevel(value: unknown): { ok: true; level: CardLevel | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, level: null };
  if (typeof value !== 'string') return { ok: false };
  const level = CARD_LEVELS.find((l) => eq(l, value));
  return level ? { ok: true, level } : { ok: false };
}

interface Reply {
  status: number;
  body?: unknown;
}

/** What a ?track= filter keeps (mirrors the API's TrackScope): the track's sections plus core, and their topics. */
interface TrackScope {
  track: CatalogTrack;
  sectionIds: Set<string>;
  topicIds: Set<string>;
}

const CODE_JUDGE = 'codeJudge';
const ok = (body: unknown): Reply => ({ status: 200, body });
const noContent = (): Reply => ({ status: 204, body: null });
const notFound = (): Reply => ({ status: 404 });
const bad = (error: string): Reply => ({ status: 400, body: { error } });
const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

class DemoApi {
  constructor(
    private readonly req: HttpRequest<unknown>,
    private readonly cat: DemoCatalog,
    private readonly store: DemoStore,
  ) {}

  private readonly now = new Date();
  private readonly today = localToday(this.now);

  handle(): Reply {
    const method = this.req.method;
    const path = this.req.url.split('?')[0].replace(/\/+$/, '');
    const seg = path.split('/').slice(2).map((s) => decodeURIComponent(s)); // drop '', 'api'
    const [a, b, c, d] = seg;
    const q = (k: string) => this.req.params.get(k) ?? undefined;
    this.backfill();

    if (method === 'GET') {
      if (a === 'tracks' && !b) return ok(this.tracks());
      if (a === 'progress' && !b) return this.progress(q('track'));
      if (a === 'rewards' && !b) return ok(this.rewards());
      if (a === 'ranks' && !b) return ok(this.cat.ranks);
      if (a === 'sections' && !b) return this.sections(q('track'));
      if (a === 'sections' && b && !c) {
        const s = this.findSection(b);
        return s ? ok(this.sectionDto(s)) : notFound();
      }
      if (a === 'cards' && !b) return this.cards(q('topicId'), q('sectionId'), q('kind'), q('level'), q('track'));
      if (a === 'cards' && b === 'due' && !c) return this.dueCards(q('topicId'), q('sectionId'), q('limit'), q('level'), q('track'));
      if (a === 'soft-skills' && b === 'lessons' && !c) return this.lessons();
      if (a === 'soft-skills' && b === 'lessons' && c && !d) return this.lesson(c);
      if (a === 'problems' && !b) return this.problems(q('section'));
      if (a === 'problems' && b && !c) return this.problem(b);
      if (a === 'problems' && b && c === 'solution') return notFound();
      if (a === 'sessions' && !b) return this.sessions();
      if (a === 'sessions' && b && !c) return this.session(b);
    } else if (method === 'POST') {
      if (a === 'cards' && b && c === 'review') return this.review(b);
      if (a === 'soft-skills' && b === 'lessons' && c && d === 'complete') return this.setLesson(c, true);
      if (a === 'problems' && b && c === 'submit') return this.submit(b);
      if (a === 'il' && !b) {
        return ok({ diagnostics: [{ line: 0, column: 0, message: NOTICE_IL }], methods: [] });
      }
      if (a === 'match' && !b) return this.match(q('track'));
      if (a === 'sessions' && !b) return this.createSession(q('track'));
      if (a === 'sessions' && b && c === 'answers') return this.answerSession(b);
    } else if (method === 'DELETE') {
      if (a === 'soft-skills' && b === 'lessons' && c && d === 'complete') return this.setLesson(c, false);
    }
    return notFound();
  }

  // ---- helpers ----
  private get body(): Record<string, unknown> {
    const b = this.req.body;
    return typeof b === 'object' && b !== null ? (b as Record<string, unknown>) : {};
  }

  private findSection(id: string) {
    return this.cat.sections.find((s) => eq(s.id, id));
  }
  private findCard(id: string) {
    return this.cat.cards.find((c) => eq(c.id, id));
  }
  private findLessonIndex(id: string) {
    return this.cat.lessons.findIndex((l) => eq(l.id, id));
  }
  private cardsOfTopic(topicId: string) {
    return this.cat.cards.filter((c) => eq(c.topicId, topicId));
  }
  private topicsIn(sectionId: string) {
    return this.cat.topics.filter((t) => eq(t.section, sectionId));
  }

  // ---- fields (tracks) ----
  private catalogTracks(): CatalogTrack[] {
    return this.cat.tracks ?? [];
  }

  private scopeOf(track: CatalogTrack): TrackScope {
    const sectionIds = new Set(
      this.cat.sections
        .filter((s) => typeof s.track === 'string' && (eq(s.track, track.id) || eq(s.track, CORE_TRACK)))
        .map((s) => s.id.toLowerCase()),
    );
    const topicIds = new Set(this.cat.topics.filter((t) => sectionIds.has(t.section.toLowerCase())).map((t) => t.id.toLowerCase()));
    return { track, sectionIds, topicIds };
  }

  /** Mirrors TrackFilter.Resolve: no track is no filter; unknown, empty or coming-soon is a 400. */
  private resolveTrack(value: string | undefined): { ok: true; scope: TrackScope | null } | { ok: false; reply: Reply } {
    if (value === undefined) return { ok: true, scope: null };
    const found = value.trim() ? this.catalogTracks().find((t) => eq(t.id, value)) : undefined;
    if (!found) {
      const ready = this.catalogTracks().filter((t) => t.status === 'ready').map((t) => t.id);
      return { ok: false, reply: bad(`track must be one of: ${ready.join(', ')}.`) };
    }
    if (found.status !== 'ready') return { ok: false, reply: bad(`track '${found.id}' is coming soon.`) };
    return { ok: true, scope: this.scopeOf(found) };
  }

  private inScope(scope: TrackScope | null, c: CardDto): boolean {
    return scope === null || scope.topicIds.has(c.topicId.toLowerCase());
  }

  private tracks(): Track[] {
    const states = this.store.getReviews();
    return this.catalogTracks().map((t) => {
      const stats = t.status === 'ready'
        ? computeStats(this.cat.cards.filter((c) => this.inScope(this.scopeOf(t), c)), states, this.today)
        : null;
      return {
        id: t.id, name: t.name, icon: t.icon, accent: t.accent, description: t.description, features: t.features,
        status: t.status, cardCount: stats?.cards ?? 0, dueCount: stats?.dueToday ?? 0,
      };
    });
  }

  // ---- sections / progress ----
  private sections(track?: string): Reply {
    const tr = this.resolveTrack(track);
    if (!tr.ok) return tr.reply;
    const scope = tr.scope;
    return ok(this.cat.sections.filter((s) => scope === null || scope.sectionIds.has(s.id.toLowerCase())).map((s) => this.sectionDto(s)));
  }

  private sectionStats(sectionId: string): SectionStatsDto {
    const topicIds = this.topicsIn(sectionId).map((t) => t.id.toLowerCase());
    const cards = this.cat.cards.filter((c) => topicIds.includes(c.topicId.toLowerCase()));
    return computeStats(cards, this.store.getReviews(), this.today);
  }

  private sectionDto(s: CatalogSection): SectionDto {
    const states = this.store.getReviews();
    return {
      id: s.id,
      name: s.name,
      icon: s.icon,
      description: s.description,
      topics: this.topicsIn(s.id).map((t) => ({
        id: t.id,
        name: t.name,
        profileWeight: t.profileWeight,
        stats: computeStats(this.cardsOfTopic(t.id), states, this.today),
      })),
      stats: this.sectionStats(s.id),
      track: s.track,
    };
  }

  /** With a track, topics, sections and problems cover the field plus core; lessons (core) and the streak stay global. */
  private progress(track?: string): Reply {
    const tr = this.resolveTrack(track);
    if (!tr.ok) return tr.reply;
    const scope = tr.scope;
    const states = this.store.getReviews();
    const sessions = this.store.getSessions();
    const lessonDone = this.store.getLessons();

    const scores = new Map<string, number[]>();
    for (const s of sessions) {
      for (const a of s.answers) {
        const topic = this.findCard(a.cardId)?.topicId;
        if (!topic) continue;
        const k = topic.toLowerCase();
        scores.set(k, [...(scores.get(k) ?? []), a.selfScore]);
      }
    }

    const topics = this.cat.topics.filter((t) => scope === null || scope.topicIds.has(t.id.toLowerCase())).map((t) => {
      const stats = computeStats(this.cardsOfTopic(t.id), states, this.today);
      const sc = scores.get(t.id.toLowerCase());
      return {
        topicId: t.id,
        name: t.name,
        profileWeight: t.profileWeight,
        cardsTotal: stats.cards,
        cardsReviewed: stats.reviewed,
        dueToday: stats.dueToday,
        avgSelfScore: sc && sc.length > 0 ? sc.reduce((x, y) => x + y, 0) / sc.length : null,
      };
    });

    const bySection = new Map<string, number>();
    const judged = scope === null || scope.track.features.includes(CODE_JUDGE);
    for (const p of judged ? this.cat.problems : []) bySection.set(p.section, (bySection.get(p.section) ?? 0) + 1);
    const problems = [...bySection.entries()]
      .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
      .map(([section, total]) => ({ section, solved: 0, total }));

    const completed = this.cat.lessons.filter((l) => Object.keys(lessonDone).some((k) => eq(k, l.id))).length;

    const days = new Set<string>();
    const dayOf = (iso: string) => {
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) days.add(localToday(d));
    };
    Object.values(states).forEach((r) => dayOf(r.lastReviewedUtc));
    Object.values(lessonDone).forEach(dayOf);
    sessions.forEach((s) => s.answers.forEach((a) => dayOf(a.answeredUtc)));

    let day = days.has(this.today) ? this.today : addDays(this.today, -1);
    let streak = 0;
    while (days.has(day)) {
      streak++;
      day = addDays(day, -1);
    }

    const progress: ProgressDto = {
      topics,
      problems,
      streakDays: streak,
      sections: this.cat.sections.filter((s) => scope === null || scope.sectionIds.has(s.id.toLowerCase())).map((s) => ({ id: s.id, name: s.name, icon: s.icon, stats: this.sectionStats(s.id) })),
      lessons: { completed, total: this.cat.lessons.length },
    };
    return ok(progress);
  }

  // ---- cards ----
  private toCardDto(c: CardDto): CardDto {
    const s = this.store.getReviews();
    const key = Object.keys(s).find((k) => eq(k, c.id));
    return {
      id: c.id,
      topicId: c.topicId,
      kind: c.kind,
      question: c.question,
      shortAnswer: c.shortAnswer,
      answerMarkdown: c.answerMarkdown,
      tags: c.tags,
      level: c.level,
      dueDate: key ? s[key].dueDate : null,
    };
  }

  /** undefined: no section filter; null: unknown section. */
  private sectionFilter(sectionId?: string): ((c: CardDto) => boolean) | null {
    if (sectionId === undefined) return () => true;
    const s = this.findSection(sectionId);
    if (!s) return null;
    const ids = this.topicsIn(s.id).map((t) => t.id.toLowerCase());
    return (c) => ids.includes(c.topicId.toLowerCase());
  }

  private cards(topicId?: string, sectionId?: string, kind?: string, level?: string, track?: string): Reply {
    const lv = parseLevel(level);
    if (!lv.ok) return bad(LEVEL_ERROR);
    if (kind !== undefined && !KINDS.some((k) => eq(k, kind))) return bad(KIND_ERROR);
    const tr = this.resolveTrack(track);
    if (!tr.ok) return tr.reply;
    const inSection = this.sectionFilter(sectionId);
    if (!inSection) return notFound();
    const out = this.cat.cards
      .filter((c) => topicId === undefined || eq(c.topicId, topicId))
      .filter(inSection)
      .filter((c) => this.inScope(tr.scope, c))
      .filter((c) => kind === undefined || eq(c.kind, kind))
      .filter((c) => lv.level === null || c.level === lv.level)
      .map((c) => this.toCardDto(c));
    return ok(out);
  }

  private dueCards(topicId?: string, sectionId?: string, limit?: string, level?: string, track?: string): Reply {
    const lv = parseLevel(level);
    if (!lv.ok) return bad(LEVEL_ERROR);
    const tr = this.resolveTrack(track);
    if (!tr.ok) return tr.reply;
    const inSection = this.sectionFilter(sectionId);
    if (!inSection) return notFound();
    const parsed = limit === undefined ? 20 : Number.parseInt(limit, 10);
    const max = Math.min(100, Math.max(1, Number.isNaN(parsed) ? 20 : parsed));
    const due = this.cat.cards
      .filter((c) => topicId === undefined || eq(c.topicId, topicId))
      .filter(inSection)
      .filter((c) => this.inScope(tr.scope, c))
      .filter((c) => lv.level === null || c.level === lv.level)
      .map((c) => this.toCardDto(c))
      .filter((d) => d.dueDate === null || d.dueDate <= this.today)
      .sort((x, y) => {
        const dx = x.dueDate ?? this.today;
        const dy = y.dueDate ?? this.today;
        return dx < dy ? -1 : dx > dy ? 1 : x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
      })
      .slice(0, max);
    return ok(due);
  }

  private review(id: string): Reply {
    const card = this.findCard(id);
    if (!card) return notFound();
    const raw = this.body['grade'];
    const grade = typeof raw === 'string' ? GRADES.find((g) => eq(g, raw)) : undefined;
    if (!grade) return bad('grade must be one of: Again, Hard, Good, Easy.');

    const reviews = this.store.getReviews();
    const key = Object.keys(reviews).find((k) => eq(k, card.id)) ?? card.id;
    const current = reviews[key] ?? newState(card.id, this.today);
    // Only a card that was due (never seen, or due today or earlier) earns XP: cramming a not-due card pays nothing.
    const wasDue = !reviews[key] || reviews[key].dueDate <= this.today;
    const next = applySm2(current, grade, this.today);
    reviews[key] = { ...next, cardId: card.id, lastReviewedUtc: this.now.toISOString() };
    this.store.setReviews(reviews);

    const items: xpRules.XpRule[] = [];
    if (wasDue) {
      items.push(xpRules.review(card.id, grade, this.today));
      // Mastered: the interval reaches 6 days from below (or from no previous state).
      if (next.intervalDays >= MASTERED_INTERVAL_DAYS && current.intervalDays < MASTERED_INTERVAL_DAYS)
        items.push(xpRules.mastered(card.id));
    }
    // A not-due review that first reaches mastery pays nothing, and must not be paid later by the backfill either:
    // record a zero-XP marker under the mastered key.
    if (!wasDue && next.intervalDays >= MASTERED_INTERVAL_DAYS && current.intervalDays < MASTERED_INTERVAL_DAYS) {
      const m = xpRules.mastered(card.id);
      const ledger = this.store.getXp();
      if (!ledger[m.key] && !ledger[BACKFILL_PREFIX + m.key]) {
        ledger[m.key] = { kind: m.kind, xp: 0, occurredUtc: this.now.toISOString(), sourceId: card.id };
        this.store.setXp(ledger);
      }
    }
    return ok({ ...next, reward: this.award(items) });
  }

  // ---- rewards ----
  private localDayOf(iso: string): string | null {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : localToday(d);
  }

  private todayXp(ledger: StoredXp): number {
    let sum = 0;
    for (const e of Object.values(ledger)) if (this.localDayOf(e.occurredUtc) === this.today) sum += e.xp;
    return sum;
  }

  private totalXp(ledger: StoredXp): number {
    return Object.values(ledger).reduce((sum, e) => sum + e.xp, 0);
  }

  /** Writes the new events (each key pays once, live or backfilled), plus the daily goal bonus. Null when nothing was earned. */
  private award(items: (xpRules.XpRule & { sourceId?: string })[]): RewardDto | null {
    const ledger = this.store.getXp();
    const seen = new Set<string>();
    const fresh = items.filter((i) => {
      if (i.xp <= 0 || seen.has(i.key) || ledger[i.key] || ledger[BACKFILL_PREFIX + i.key]) return false;
      seen.add(i.key);
      return true;
    });
    if (fresh.length === 0) return null;

    const totalBefore = this.totalXp(ledger);
    const todayBefore = this.todayXp(ledger);
    const occurredUtc = this.now.toISOString();
    let gained = 0;
    for (const f of fresh) {
      ledger[f.key] = { kind: f.kind, xp: f.xp, occurredUtc, ...(f.sourceId ? { sourceId: f.sourceId } : {}) };
      gained += f.xp;
    }
    const goal = xpRules.dailyGoal(this.today);
    if (todayBefore < xpRules.DAILY_GOAL_XP && todayBefore + gained >= xpRules.DAILY_GOAL_XP && !ledger[goal.key]) {
      ledger[goal.key] = { kind: goal.kind, xp: goal.xp, occurredUtc };
      gained += goal.xp;
    }
    this.store.setXp(ledger);

    const before = evaluateRank(this.cat.ranks, totalBefore);
    const after = evaluateRank(this.cat.ranks, totalBefore + gained);
    return {
      xpGained: gained,
      totalXp: totalBefore + gained,
      leveledUp: before.rank.id !== after.rank.id || after.stars > before.stars,
      rank: after.rank,
    };
  }

  /**
   * Credits progress that predates the ledger (or survived a ledger reset), with original timestamps and no daily goals.
   * Runs on every request and is idempotent: a rule is skipped when its live or backfill key already exists. Writes
   * only when something was added. Stored entries with non-string timestamps are ignored.
   */
  private backfill(): void {
    const ledger = this.store.getXp();
    let added = false;
    const add = (rule: xpRules.XpRule, sourceId: string, occurredUtc: unknown) => {
      const key = BACKFILL_PREFIX + rule.key;
      if (typeof occurredUtc !== 'string' || rule.xp <= 0 || ledger[rule.key] || ledger[key]) return;
      ledger[key] = { kind: rule.kind, xp: rule.xp, occurredUtc, sourceId };
      added = true;
    };

    for (const [id, r] of Object.entries(this.store.getReviews())) {
      if (typeof r === 'object' && r !== null && r.intervalDays >= MASTERED_INTERVAL_DAYS) {
        const cardId = this.findCard(r.cardId ?? id)?.id ?? r.cardId ?? id;
        add(xpRules.mastered(cardId), cardId, r.lastReviewedUtc);
      }
    }
    for (const [id, completedUtc] of Object.entries(this.store.getLessons())) {
      const lessonId = this.cat.lessons.find((l) => eq(l.id, id))?.id ?? id;
      add(xpRules.lesson(lessonId), lessonId, completedUtc);
    }
    for (const s of this.store.getSessions()) {
      const answers = Array.isArray(s.answers) ? s.answers : [];
      for (const a of answers) {
        if (xpRules.answerQualifies(a.answerText)) add(xpRules.answer(s.id, a.cardId), a.cardId, a.answeredUtc);
      }
      const questions = Array.isArray(s.questionCardIds) ? s.questionCardIds.length : 0;
      if (xpRules.sessionQualifies(questions, answers.length)) {
        const last = answers.reduce((m, a) => (typeof a.answeredUtc === 'string' && a.answeredUtc > m ? a.answeredUtc : m), '');
        add(xpRules.sessionDone(s.id), s.id, last || undefined);
      }
    }
    if (added) this.store.setXp(ledger);
  }

  private label(kind: string, sourceId?: string): string {
    switch (kind) {
      case 'review': return 'Reviewed a card';
      case 'mastered': return 'Mastered a card';
      case 'solved': {
        const p = sourceId ? this.cat.problems.find((x) => eq(x.id, sourceId)) : undefined;
        return p ? `Solved ${p.title}` : 'Solved a problem';
      }
      case 'lesson': {
        const l = sourceId ? this.cat.lessons.find((x) => eq(x.id, sourceId)) : undefined;
        return l ? `Finished lesson: ${l.title}` : 'Finished a lesson';
      }
      case 'answer': return 'Answered a mock question';
      case 'session': return 'Finished a mock interview';
      case 'daily': return 'Daily goal reached';
      default: return 'Earned XP';
    }
  }

  private rewards(): RewardsDto {
    const ledger = this.store.getXp();
    const total = this.totalXp(ledger);
    const today = this.todayXp(ledger);
    const status = evaluateRank(this.cat.ranks, total);
    const recent: RecentXpDto[] = Object.values(ledger)
      .filter((e) => e.xp > 0)
      .map((e, i) => ({ e, i }))
      .sort((x, y) => (x.e.occurredUtc < y.e.occurredUtc ? 1 : x.e.occurredUtc > y.e.occurredUtc ? -1 : y.i - x.i))
      .slice(0, RECENT_COUNT)
      .map(({ e }) => ({ kind: e.kind, xp: e.xp, occurredUtc: e.occurredUtc, label: this.label(e.kind, e.sourceId) }));
    return {
      totalXp: total,
      todayXp: today,
      dailyGoal: xpRules.DAILY_GOAL_XP,
      dailyGoalMet: today >= xpRules.DAILY_GOAL_XP,
      rank: status.rank,
      nextRank: status.nextRank,
      progressPercent: status.progressPercent,
      stars: status.stars,
      recent,
    };
  }

  // ---- lessons ----
  private lessons(): Reply {
    const done = Object.keys(this.store.getLessons());
    const out: LessonSummaryDto[] = this.cat.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      summary: l.summary,
      minutes: l.minutes,
      order: l.order,
      relatedTopicIds: l.relatedTopicIds,
      completed: done.some((k) => eq(k, l.id)),
    }));
    return ok(out);
  }

  private lesson(id: string): Reply {
    const i = this.findLessonIndex(id);
    if (i < 0) return notFound();
    const l = this.cat.lessons[i];
    const done = Object.keys(this.store.getLessons());
    return ok({
      id: l.id,
      title: l.title,
      summary: l.summary,
      minutes: l.minutes,
      order: l.order,
      relatedTopicIds: l.relatedTopicIds,
      completed: done.some((k) => eq(k, l.id)),
      markdown: l.markdown,
      prevId: i > 0 ? this.cat.lessons[i - 1].id : null,
      nextId: i < this.cat.lessons.length - 1 ? this.cat.lessons[i + 1].id : null,
    });
  }

  private setLesson(id: string, complete: boolean): Reply {
    const i = this.findLessonIndex(id);
    if (i < 0) return notFound();
    const lessonId = this.cat.lessons[i].id;
    const done = this.store.getLessons();
    const existing = Object.keys(done).find((k) => eq(k, lessonId));
    if (complete) {
      if (!existing) done[lessonId] = this.now.toISOString();
    } else if (existing) {
      delete done[existing];
    }
    this.store.setLessons(done);
    return complete ? ok({ reward: this.award([{ ...xpRules.lesson(lessonId), sourceId: lessonId }]) }) : noContent();
  }

  // ---- problems ----
  private summary(p: CatalogProblem): ProblemSummary {
    return { id: p.id, title: p.title, section: p.section, pattern: p.pattern, difficulty: p.difficulty, tags: p.tags, solved: false };
  }

  private problems(section?: string): Reply {
    const list = this.cat.problems
      .filter((p) => !section || !section.trim() || eq(p.section, section))
      .map((p) => this.summary(p));
    return ok(list);
  }

  private problem(id: string): Reply {
    const p = this.cat.problems.find((x) => eq(x.id, id));
    if (!p) return notFound();
    return ok({
      ...this.summary(p),
      descriptionMarkdown: p.descriptionMarkdown,
      starterCode: p.starterCode,
      methodName: p.methodName,
      visibleTests: p.visibleTests,
      lastSubmissionCode: null,
    });
  }

  private submit(id: string): Reply {
    if (!this.cat.problems.some((x) => eq(x.id, id))) return notFound();
    const code = this.body['code'];
    if (typeof code !== 'string' || !code.trim()) return bad('Code is required.');
    return ok({ status: 'Crashed', diagnostics: [], tests: [], stdout: NOTICE_SUBMIT });
  }

  // ---- match / sessions ----
  private match(track?: string): Reply {
    const tr = this.resolveTrack(track);
    if (!tr.ok) return tr.reply;
    const jd = this.body['jobDescription'];
    return ok(matchJob(this.cat.topics, typeof jd === 'string' ? jd : null, tr.scope?.topicIds));
  }

  private toQuestion(c: CardDto): SessionQuestionDto {
    return { cardId: c.id, question: c.question, topicId: c.topicId };
  }

  /** ?track= limits the topic pool when the session is created; reading or answering never needs it. */
  private createSession(track?: string): Reply {
    const b = this.body;
    const count = typeof b['questionCount'] === 'number' ? (b['questionCount'] as number) : 10;
    const minutes = typeof b['minutes'] === 'number' ? (b['minutes'] as number) : 45;
    if (count < 1 || count > 30) return bad('questionCount must be between 1 and 30.');
    if (minutes < 5 || minutes > 120) return bad('minutes must be between 5 and 120.');
    const lv = parseLevel(b['level']);
    if (!lv.ok) return bad(LEVEL_ERROR);
    const tr = this.resolveTrack(track);
    if (!tr.ok) return tr.reply;
    const scope = tr.scope;

    const jd = typeof b['jobDescription'] === 'string' && b['jobDescription'].trim() ? (b['jobDescription'] as string) : null;
    let topicIds: string[];
    const ids = b['topicIds'];
    if (jd !== null) topicIds = matchJob(this.cat.topics, jd, scope?.topicIds).studyTopicIds;
    else if (Array.isArray(ids) && ids.length > 0)
      topicIds = ids
        .filter((x): x is string => typeof x === 'string')
        .filter((x) => scope === null || scope.topicIds.has(x.toLowerCase()));
    else return bad('Provide topicIds or jobDescription.');

    const { cards: picked, levelFilled } = pickCardsAtLevel(this.cat.cards, topicIds, count, lv.level, Math.random);
    if (picked.length === 0) return bad('No questions available for the selected topics.');

    const seen = new Set<string>();
    const distinct = topicIds.filter((t) => !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()));
    const ends = new Date(this.now.getTime() + minutes * 60_000);
    const session: StoredSession = {
      id: uuid(),
      startedUtc: this.now.toISOString(),
      endsUtc: ends.toISOString(),
      topicIds: distinct,
      questionCardIds: picked.map((c) => c.id),
      answers: [],
    };
    this.store.setSessions([...this.store.getSessions(), session]);
    return ok({
      id: session.id,
      startedUtc: session.startedUtc,
      endsUtc: session.endsUtc,
      questions: picked.map((c) => this.toQuestion(c)),
      levelFilled,
    });
  }

  private answerSession(id: string): Reply {
    const sessions = this.store.getSessions();
    const session = sessions.find((s) => eq(s.id, id));
    if (!session) return notFound();

    const b = this.body;
    const score = b['selfScore'];
    if (typeof score !== 'number' || !Number.isInteger(score) || score < 0 || score > 4)
      return bad('selfScore must be between 0 and 4.');
    const cardId = b['cardId'];
    if (typeof cardId !== 'string' || !cardId.trim()) return bad('cardId is required.');

    const qid = session.questionCardIds.find((q) => eq(q, cardId));
    const card = qid ? this.findCard(qid) : undefined;
    if (!card) return bad('Card is not part of this session.');
    if (session.answers.some((a) => eq(a.cardId, card.id))) return { status: 409, body: { error: 'This question was already answered.' } };

    session.answers.push({
      cardId: card.id,
      answerText: typeof b['answerText'] === 'string' ? (b['answerText'] as string) : '',
      selfScore: score,
      late: this.now.getTime() > new Date(session.endsUtc).getTime(),
      answeredUtc: this.now.toISOString(),
    });
    this.store.setSessions(sessions);

    const items: (xpRules.XpRule & { sourceId?: string })[] = [];
    if (xpRules.answerQualifies(b['answerText'])) items.push({ ...xpRules.answer(session.id, card.id), sourceId: card.id });
    if (xpRules.sessionQualifies(session.questionCardIds.length, session.answers.length))
      items.push({ ...xpRules.sessionDone(session.id), sourceId: session.id });
    return ok({ shortAnswer: card.shortAnswer, answerMarkdown: card.answerMarkdown, reward: this.award(items) });
  }

  private average(s: StoredSession): number | null {
    return s.answers.length === 0 ? null : s.answers.reduce((x, a) => x + a.selfScore, 0) / s.answers.length;
  }

  private sessions(): Reply {
    const list = [...this.store.getSessions()]
      .sort((x, y) => (x.startedUtc < y.startedUtc ? 1 : x.startedUtc > y.startedUtc ? -1 : 0))
      .map((s) => ({
        id: s.id,
        startedUtc: s.startedUtc,
        endsUtc: s.endsUtc,
        questionCount: s.questionCardIds.length,
        answeredCount: s.answers.length,
        averageScore: this.average(s),
      }));
    return ok(list);
  }

  private session(id: string): Reply {
    const s = this.store.getSessions().find((x) => eq(x.id, id));
    if (!s) return notFound();
    const detail: SessionDetailDto = {
      id: s.id,
      startedUtc: s.startedUtc,
      endsUtc: s.endsUtc,
      topicIds: s.topicIds,
      questions: s.questionCardIds
        .map((cid) => this.findCard(cid))
        .filter((c): c is CardDto => !!c)
        .map((c) => this.toQuestion(c)),
      answers: [...s.answers]
        .sort((x, y) => (x.answeredUtc < y.answeredUtc ? -1 : x.answeredUtc > y.answeredUtc ? 1 : 0))
        .map((a) => ({
          cardId: a.cardId,
          answerText: a.answerText,
          selfScore: a.selfScore,
          late: a.late,
          answeredUtc: a.answeredUtc,
          topicId: this.findCard(a.cardId)?.topicId ?? null,
        })),
      averageScore: this.average(s),
    };
    return ok(detail);
  }
}

/** Answers every /api/ request from the bundled catalog and localStorage; everything else passes through. */
export const demoApiInterceptor: HttpInterceptorFn = (req, next): Observable<HttpEvent<unknown>> => {
  if (!req.url.startsWith('/api/')) return next(req);
  const catalog = inject(DemoCatalogService);
  const store = inject(DemoStore);
  return from(catalog.load()).pipe(
    catchError(() =>
      throwError(
        () => new HttpErrorResponse({ status: 503, statusText: 'Service Unavailable', url: req.url, error: { error: 'The demo catalog could not be loaded.' } }),
      ),
    ),
    switchMap((cat) => {
      const reply = new DemoApi(req, cat, store).handle();
      if (reply.status >= 400) {
        return throwError(
          () => new HttpErrorResponse({ status: reply.status, statusText: reply.status === 404 ? 'Not Found' : 'Error', url: req.url, error: reply.body ?? null }),
        );
      }
      return of(new HttpResponse({ status: reply.status, url: req.url, body: reply.body ?? null }));
    }),
  );
};
