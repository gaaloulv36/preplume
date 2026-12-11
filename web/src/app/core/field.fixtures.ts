import { computed, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Track } from './api.models';
import { CODE_JUDGE, IL_EXPLORER } from './field.service';

/** Test fixtures for fields (tracks). */
export const track = (id: string, over: Partial<Track> = {}): Track => ({
  id,
  name: `Name ${id}`,
  icon: 'code-2',
  accent: 'violet',
  description: `About ${id}`,
  features: [],
  status: 'ready',
  cardCount: 0,
  dueCount: 0,
  ...over,
});

export const TRACKS: Track[] = [
  track('software', { name: 'Software Engineering', features: [CODE_JUDGE, IL_EXPLORER] }),
  track('mechanical', { name: 'Mechanical Engineering', icon: 'cog', accent: 'orange', status: 'coming-soon' }),
];

/**
 * A FieldService stand-in for page specs. `trackId` is null until the tracks "load" (pass null to
 * start there); `switchTo` changes field the way the real service does once loaded.
 */
export function fieldStub(id: string | null = 'software', features: string[] = [CODE_JUDGE, IL_EXPLORER]) {
  const trackId = signal<string | null>(id);
  const failed = signal(false);
  const current = signal<Track | null>(id === null ? null : track(id, { features }));
  const loadCalls = signal(0);
  return {
    trackId,
    failed,
    current,
    loadCalls,
    /** Counts calls; a spec "answers" by calling `switchTo` (success) or leaving `failed` set. */
    load(): Observable<void> {
      loadCalls.update(n => n + 1);
      return of(undefined);
    },
    ready: computed(() => trackId() !== null),
    has: (feature: string) => current()?.features.includes(feature) ?? true,
    switchTo(next: string, over: Partial<Track> = {}) {
      current.set(track(next, over));
      trackId.set(next);
    },
  };
}
