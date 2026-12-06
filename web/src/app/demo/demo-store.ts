import { Injectable } from '@angular/core';
import { Sm2State } from './logic/sm2';

export type StoredReview = Sm2State & { lastReviewedUtc: string };
export type StoredReviews = Record<string, StoredReview>;
/** lessonId -> completed (ISO UTC) */
export type StoredLessons = Record<string, string>;

export interface StoredAnswer {
  cardId: string;
  answerText: string;
  selfScore: number;
  late: boolean;
  answeredUtc: string;
}

export interface StoredSession {
  id: string;
  startedUtc: string;
  endsUtc: string;
  topicIds: string[];
  questionCardIds: string[];
  answers: StoredAnswer[];
}

const REVIEWS = 'preplume-demo:reviews';
const LESSONS = 'preplume-demo:lessons';
const SESSIONS = 'preplume-demo:sessions';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Typed localStorage access; invalid JSON or the wrong shape resets that key to empty. */
@Injectable({ providedIn: 'root' })
export class DemoStore {
  getReviews(): StoredReviews {
    return this.read<StoredReviews>(REVIEWS, {}, isRecord);
  }
  setReviews(v: StoredReviews): void {
    this.write(REVIEWS, v);
  }
  getLessons(): StoredLessons {
    return this.read<StoredLessons>(LESSONS, {}, isRecord);
  }
  setLessons(v: StoredLessons): void {
    this.write(LESSONS, v);
  }
  getSessions(): StoredSession[] {
    return this.read<StoredSession[]>(SESSIONS, [], Array.isArray);
  }
  setSessions(v: StoredSession[]): void {
    this.write(SESSIONS, v);
  }

  private read<T>(key: string, empty: T, valid: (v: unknown) => boolean): T {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return empty;
      const parsed: unknown = JSON.parse(raw);
      if (valid(parsed)) return parsed as T;
    } catch {
      // fall through to reset
    }
    this.write(key, empty);
    return empty;
  }

  private write(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // storage unavailable or full: the demo keeps working without persistence
    }
  }
}
