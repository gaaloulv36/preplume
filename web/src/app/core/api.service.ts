import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AnswerResponse,
  CardDto,
  CardKind,
  CreateSessionRequest,
  IlResult,
  JobMatch,
  LessonDetailDto,
  LessonSummaryDto,
  ProblemDetail,
  ProblemSummary,
  ProgressDto,
  ReviewGrade,
  ReviewState,
  RunResult,
  SectionDto,
  SessionCreatedDto,
  SessionDetailDto,
  SessionSummaryDto,
  SolutionResponse,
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
}

export interface DueCardQuery {
  topicId?: string;
  sectionId?: string;
  limit?: number;
}

const enc = encodeURIComponent;

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  getProgress(): Observable<ProgressDto> {
    return this.http.get<ProgressDto>('/api/progress');
  }

  getSections(): Observable<SectionDto[]> {
    return this.http.get<SectionDto[]>('/api/sections');
  }

  getSection(id: string): Observable<SectionDto> {
    return this.http.get<SectionDto>(`/api/sections/${enc(id)}`);
  }

  getCards(opts: CardQuery = {}): Observable<CardDto[]> {
    const { topicId, sectionId, kind } = opts;
    return this.http.get<CardDto[]>('/api/cards', { params: params({ topicId, sectionId, kind }) });
  }

  getDueCards(opts: DueCardQuery = {}): Observable<CardDto[]> {
    const { topicId, sectionId, limit } = opts;
    return this.http.get<CardDto[]>('/api/cards/due', { params: params({ topicId, sectionId, limit }) });
  }

  getLessons(): Observable<LessonSummaryDto[]> {
    return this.http.get<LessonSummaryDto[]>('/api/soft-skills/lessons');
  }

  getLesson(id: string): Observable<LessonDetailDto> {
    return this.http.get<LessonDetailDto>(`/api/soft-skills/lessons/${enc(id)}`);
  }

  completeLesson(id: string): Observable<void> {
    return this.http.post<void>(`/api/soft-skills/lessons/${enc(id)}/complete`, null);
  }

  uncompleteLesson(id: string): Observable<void> {
    return this.http.delete<void>(`/api/soft-skills/lessons/${enc(id)}/complete`);
  }

  reviewCard(id: string, grade: ReviewGrade): Observable<ReviewState> {
    return this.http.post<ReviewState>(`/api/cards/${encodeURIComponent(id)}/review`, { grade });
  }

  getProblems(section?: string): Observable<ProblemSummary[]> {
    return this.http.get<ProblemSummary[]>('/api/problems', { params: params({ section }) });
  }

  getProblem(id: string): Observable<ProblemDetail> {
    return this.http.get<ProblemDetail>(`/api/problems/${encodeURIComponent(id)}`);
  }

  submit(id: string, code: string): Observable<RunResult> {
    return this.http.post<RunResult>(`/api/problems/${encodeURIComponent(id)}/submit`, { code });
  }

  getSolution(id: string): Observable<SolutionResponse> {
    return this.http.get<SolutionResponse>(`/api/problems/${encodeURIComponent(id)}/solution`);
  }

  disassemble(code: string, optimize: boolean): Observable<IlResult> {
    return this.http.post<IlResult>('/api/il', { code, optimize });
  }

  match(jobDescription: string): Observable<JobMatch> {
    return this.http.post<JobMatch>('/api/match', { jobDescription });
  }

  createSession(req: CreateSessionRequest): Observable<SessionCreatedDto> {
    return this.http.post<SessionCreatedDto>('/api/sessions', req);
  }

  answer(sessionId: string, cardId: string, answerText: string, selfScore: number): Observable<AnswerResponse> {
    return this.http.post<AnswerResponse>(`/api/sessions/${encodeURIComponent(sessionId)}/answers`, {
      cardId,
      answerText,
      selfScore,
    });
  }

  getSessions(): Observable<SessionSummaryDto[]> {
    return this.http.get<SessionSummaryDto[]>('/api/sessions');
  }

  getSession(id: string): Observable<SessionDetailDto> {
    return this.http.get<SessionDetailDto>(`/api/sessions/${encodeURIComponent(id)}`);
  }
}
