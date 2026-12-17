// Mirrors the JSON contract of src/InterviewPrep.Api (camelCase, enums as strings).
// DateOnly -> 'YYYY-MM-DD'; DateTime -> ISO 8601 string; Guid -> string.

/** Coding-problem difficulty (drives solved-XP). Cards use CardLevel. */
export type Difficulty = 'Easy' | 'Medium' | 'Hard';
/** Interview level of a card, lowest to highest. */
export type CardLevel = 'junior' | 'mid' | 'senior' | 'olympian';
export const CARD_LEVELS: readonly CardLevel[] = ['junior', 'mid', 'senior', 'olympian'];
export type CardKind = 'Technical' | 'Concept' | 'Behavioral';
export type ReviewGrade = 'Again' | 'Hard' | 'Good' | 'Easy';
export type RunStatus =
  | 'Passed'
  | 'Failed'
  | 'CompileError'
  | 'RuntimeError'
  | 'TimeLimitExceeded'
  | 'Crashed';

// ---- Cards ----
export interface CardDto {
  id: string;
  topicId: string;
  kind: CardKind;
  question: string;
  /** Two or three sentences to say out loud; plain text. */
  shortAnswer: string;
  answerMarkdown: string;
  tags: string[];
  level: CardLevel;
  dueDate: string | null;
}

/** Response of POST /api/cards/{id}/review (the new Core ReviewState). */
export interface ReviewState {
  cardId: string;
  easeFactor: number;
  repetitions: number;
  intervalDays: number;
  dueDate: string;
}

/** POST /api/cards/{id}/review: the ReviewState fields plus the optional XP reward. */
export interface ReviewResponse extends ReviewState {
  reward?: RewardDto | null;
}

// ---- Execution ----
export interface CompileDiagnostic {
  line: number;
  column: number;
  message: string;
}

export interface TestOutcome {
  name: string;
  passed: boolean;
  hidden: boolean;
  actualJson: string | null;
  expectedJson: string | null;
  error: string | null;
  elapsedMs: number;
}

export interface RunResult {
  status: RunStatus;
  diagnostics: CompileDiagnostic[];
  tests: TestOutcome[];
  stdout: string;
}

/** POST /api/problems/{id}/submit: the RunResult fields plus the optional XP reward. */
export interface SubmitResponse extends RunResult {
  reward?: RewardDto | null;
}

// ---- Problems ----
export interface ProblemSummary {
  id: string;
  title: string;
  section: string;
  pattern: string;
  difficulty: Difficulty;
  tags: string[];
  solved: boolean;
}

export interface VisibleTest {
  name: string;
  args: unknown[];
  expected: unknown;
}

export interface ProblemDetail extends ProblemSummary {
  descriptionMarkdown: string;
  starterCode: string;
  methodName: string;
  visibleTests: VisibleTest[];
  lastSubmissionCode: string | null;
}

export interface SolutionResponse {
  code: string;
}

// ---- IL ----
export interface IlMethod {
  typeName: string;
  methodName: string;
  il: string;
}

export interface IlResult {
  diagnostics: CompileDiagnostic[];
  methods: IlMethod[];
}

// ---- Job match ----
export interface TopicHit {
  topicId: string;
  name: string;
  mentions: number;
  profileWeight: number;
}

export interface JobMatch {
  strengths: TopicHit[];
  gaps: TopicHit[];
  studyTopicIds: string[];
  coveragePercent: number;
}

// ---- Sessions ----
export interface CreateSessionRequest {
  topicIds?: string[];
  jobDescription?: string;
  questionCount?: number;
  minutes?: number;
  /** Null or absent means Mixed (any level). */
  level?: CardLevel | null;
}

export interface SessionQuestionDto {
  cardId: string;
  question: string;
  topicId: string;
}

export interface SessionCreatedDto {
  id: string;
  startedUtc: string;
  endsUtc: string;
  questions: SessionQuestionDto[];
  /** True when the chosen level had too few cards and adjacent levels filled the session. */
  levelFilled: boolean;
}

export interface AnswerResponse {
  shortAnswer: string;
  answerMarkdown: string;
  reward?: RewardDto | null;
}

export interface SessionSummaryDto {
  id: string;
  startedUtc: string;
  endsUtc: string;
  questionCount: number;
  answeredCount: number;
  averageScore: number | null;
}

export interface SessionAnswerDto {
  cardId: string;
  answerText: string;
  selfScore: number;
  late: boolean;
  answeredUtc: string;
  topicId: string | null;
}

export interface SessionDetailDto {
  id: string;
  startedUtc: string;
  endsUtc: string;
  topicIds: string[];
  questions: SessionQuestionDto[];
  answers: SessionAnswerDto[];
  averageScore: number | null;
}

// ---- Progress ----
export interface TopicProgressDto {
  topicId: string;
  name: string;
  /** CV strength, 0-3. */
  profileWeight: number;
  cardsTotal: number;
  cardsReviewed: number;
  dueToday: number;
  avgSelfScore: number | null;
}

export interface SectionProgressDto {
  section: string;
  solved: number;
  total: number;
}

export interface SectionProgressItemDto {
  id: string;
  name: string;
  /** Lucide icon name (kebab-case). */
  icon: string;
  stats: SectionStatsDto;
}

export interface LessonProgressDto {
  completed: number;
  total: number;
}

export interface ProgressDto {
  topics: TopicProgressDto[];
  problems: SectionProgressDto[];
  streakDays: number;
  sections: SectionProgressItemDto[];
  lessons: LessonProgressDto;
}

// ---- Sections ----
/** Card statistics for a section or topic. A card is mastered when its interval is >= 6 days. */
export interface SectionStatsDto {
  cards: number;
  reviewed: number;
  mastered: number;
  dueToday: number;
  /** round(100 * mastered / cards), 0 when there are no cards. */
  masteryPercent: number;
  /** Cards per interview level (always sent by the API; optional so older fixtures stay valid). */
  levels?: LevelMix;
}

export type LevelMix = Record<CardLevel, number>;

export interface SectionTopicDto {
  id: string;
  name: string;
  /** CV strength, 0-3. */
  profileWeight: number;
  stats: SectionStatsDto;
}

export interface SectionDto {
  id: string;
  name: string;
  /** Lucide icon name (kebab-case). */
  icon: string;
  description: string;
  topics: SectionTopicDto[];
  stats: SectionStatsDto;
  /** The section's field (track) id, or 'core' when it is shown in every field. */
  track?: string;
}

// ---- Fields (tracks) ----
export type TrackStatus = 'ready' | 'coming-soon';

/** The reserved track of sections shown in every field. */
export const CORE_TRACK = 'core';

/** `fieldId` is null until the user chooses a field. */
export interface UserSettings {
  fieldId: string | null;
}

/** A field (internally a track), e.g. Software Engineering. Counts cover the field plus core; 0 while coming soon. */
export interface Track {
  id: string;
  name: string;
  /** Lucide icon name (kebab-case). */
  icon: string;
  /** Accent token name, e.g. 'violet'. */
  accent: string;
  description: string;
  /** Feature flags such as 'codeJudge' and 'ilExplorer'. */
  features: string[];
  status: TrackStatus;
  cardCount: number;
  dueCount: number;
}

// ---- Soft skills ----
export interface LessonSummaryDto {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  order: number;
  relatedTopicIds: string[];
  completed: boolean;
}

export interface LessonDetailDto extends LessonSummaryDto {
  markdown: string;
  prevId: string | null;
  nextId: string | null;
}

/** POST /api/soft-skills/lessons/{id}/complete. */
export interface LessonCompleteResponse {
  reward?: RewardDto | null;
}

// ---- Rewards (mythic ranks) ----
export interface RankDto {
  id: string;
  name: string;
  title: string;
  /** Lucide icon name (kebab-case). */
  icon: string;
  lore: string;
  minXp: number;
}

/** XP earned by one action; null on the response when nothing was earned. */
export interface RewardDto {
  xpGained: number;
  totalXp: number;
  leveledUp: boolean;
  rank: RankDto;
}

export interface RecentXpDto {
  kind: string;
  xp: number;
  occurredUtc: string;
  label: string;
}

export interface RewardsDto {
  totalXp: number;
  todayXp: number;
  dailyGoal: number;
  dailyGoalMet: boolean;
  rank: RankDto;
  /** Null at Zeus; from there on the target is the next star. */
  nextRank: RankDto | null;
  /** Progress to the next rank (or the next star beyond Zeus), 0-100. */
  progressPercent: number;
  stars: number;
  recent: RecentXpDto[];
}
