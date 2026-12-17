import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AnswerResponse,
  CardDto,
  CardKind,
  CardLevel,
  CreateSessionRequest,
  IlResult,
  JobMatch,
  LessonCompleteResponse,
  LessonDetailDto,
  LessonSummaryDto,
  ProblemDetail,
  ProblemSummary,
  ProgressDto,
  RankDto,
  ReviewGrade,
  ReviewResponse,
  RewardsDto,
  SectionDto,
  SessionCreatedDto,
  SessionDetailDto,
  SessionSummaryDto,
  SolutionResponse,
  SubmitResponse,
  Track,
  UserSettings,
} from './api.models';

function params(values: Record<string, string | number | undefined | null>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(values)) {
    if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
  }
  return p;
}

export interface CardQuery {
  topicId?: string;
  sectionId?: string;
  kind?: CardKind;
  level?: CardLevel;
  /** Field id: only that field's cards plus core. Omit for every field. */
  track?: string;
}

export interface DueCardQuery {
  topicId?: string;
  sectionId?: string;
  limit?: number;
  level?: CardLevel;
  /** Field id: only that field's cards plus core. Omit for every field. */
  track?: string;
}

const enc = encodeURIComponent;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  /** The signed-in user's saved choices; `fieldId` is null until they choose a field. */
  getSettings(): Observable<UserSettings> {
    return this.http.get<UserSettings>('/api/settings');
  }

  saveSettings(settings: { fieldId: string }): Observable<UserSettings> {
    return this.http.put<UserSettings>('/api/settings', settings);
  }

  /** Every field with its card and due counts. */
  getTracks(): Observable<Track[]> {
    return this.http.get<Track[]>('/api/tracks');
  }

  /** With a track, topics, sections and problems cover that field plus core; XP and the streak stay global. */
  getProgress(track?: string): Observable<ProgressDto> {
    return this.http.get<ProgressDto>('/api/progress', { params: params({ track }) });
  }

  getSections(track?: string): Observable<SectionDto[]> {
    return this.http.get<SectionDto[]>('/api/sections', { params: params({ track }) });
  }

  getSection(id: string): Observable<SectionDto> {
    return this.http.get<SectionDto>(`/api/sections/${enc(id)}`);
  }

  getCards(opts: CardQuery = {}): Observable<CardDto[]> {
    const { topicId, sectionId, kind, level, track } = opts;
    return this.http.get<CardDto[]>('/api/cards', { params: params({ topicId, sectionId, kind, level, track }) });
  }

  getDueCards(opts: DueCardQuery = {}): Observable<CardDto[]> {
    const { topicId, sectionId, limit, level, track } = opts;
    return this.http.get<CardDto[]>('/api/cards/due', { params: params({ topicId, sectionId, limit, level, track }) });
  }

  getLessons(): Observable<LessonSummaryDto[]> {
    return this.http.get<LessonSummaryDto[]>('/api/soft-skills/lessons');
  }

  getLesson(id: string): Observable<LessonDetailDto> {
    return this.http.get<LessonDetailDto>(`/api/soft-skills/lessons/${enc(id)}`);
  }

  completeLesson(id: string): Observable<LessonCompleteResponse> {
    return this.http.post<LessonCompleteResponse>(`/api/soft-skills/lessons/${enc(id)}/complete`, null);
  }

  uncompleteLesson(id: string): Observable<void> {
    return this.http.delete<void>(`/api/soft-skills/lessons/${enc(id)}/complete`);
  }

  reviewCard(id: string, grade: ReviewGrade): Observable<ReviewResponse> {
    return this.http.post<ReviewResponse>(`/api/cards/${encodeURIComponent(id)}/review`, { grade });
  }

  getProblems(section?: string): Observable<ProblemSummary[]> {
    return this.http.get<ProblemSummary[]>('/api/problems', { params: params({ section }) });
  }

  getProblem(id: string): Observable<ProblemDetail> {
    return this.http.get<ProblemDetail>(`/api/problems/${encodeURIComponent(id)}`);
  }

  submit(id: string, code: string): Observable<SubmitResponse> {
    return this.http.post<SubmitResponse>(`/api/problems/${encodeURIComponent(id)}/submit`, { code });
  }

  getSolution(id: string): Observable<SolutionResponse> {
    return this.http.get<SolutionResponse>(`/api/problems/${encodeURIComponent(id)}/solution`);
  }

  disassemble(code: string, optimize: boolean): Observable<IlResult> {
    return this.http.post<IlResult>('/api/il', { code, optimize });
  }

  /** With a track, only that field's topics plus core are scored. */
  match(jobDescription: string, track?: string): Observable<JobMatch> {
    return this.http.post<JobMatch>('/api/match', { jobDescription }, { params: params({ track }) });
  }

  /** With a track, the topic pool is limited to that field plus core. */
  createSession(req: CreateSessionRequest, track?: string): Observable<SessionCreatedDto> {
    return this.http.post<SessionCreatedDto>('/api/sessions', req, { params: params({ track }) });
  }

  answer(sessionId: string, cardId: string, answerText: string, selfScore: number): Observable<AnswerResponse> {
    return this.http.post<AnswerResponse>(`/api/sessions/${encodeURIComponent(sessionId)}/answers`, {
      cardId,
      answerText,
      selfScore,
    });
  }

  getRewards(): Observable<RewardsDto> {
    return this.http.get<RewardsDto>('/api/rewards');
  }

  /** The whole rank ladder, ascending by minXp. */
  getRanks(): Observable<RankDto[]> {
    return this.http.get<RankDto[]>('/api/ranks');
  }

  getSessions(): Observable<SessionSummaryDto[]> {
    return this.http.get<SessionSummaryDto[]>('/api/sessions');
  }

  getSession(id: string): Observable<SessionDetailDto> {
    return this.http.get<SessionDetailDto>(`/api/sessions/${encodeURIComponent(id)}`);
  }
}
