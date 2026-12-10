import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';
import { ApiService } from './api.service';
import { Track } from './api.models';

/** localStorage key of the chosen field (track) id. */
export const FIELD_STORAGE_KEY = 'preplume:field';
/** Track features that gate pages and navigation. */
export const CODE_JUDGE = 'codeJudge';
export const IL_EXPLORER = 'ilExplorer';
/** The ready field used before /api/tracks answers, so a stale stored id is never sent. */
export const DEFAULT_FIELD = 'software';

function readStored(): string | null {
  try {
    return localStorage.getItem(FIELD_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * The selected field (internally a track). The choice lives in localStorage like the theme; an
 * unknown or not-ready stored id falls back to the first ready field once the tracks are loaded.
 * Tracks load on demand (`load()`): the shell, the picker and the feature guard ask for them.
 */
@Injectable({ providedIn: 'root' })
export class FieldService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly stored = signal<string | null>(readStored());
  private readonly list = signal<Track[]>([]);
  private load$: Observable<void> | null = null;

  readonly tracks: Signal<Track[]> = this.list.asReadonly();
  /** Whether the user picked a field before (the first-run picker shows until then). */
  readonly hasChosen = computed(() => this.stored() !== null);
  /** The selected ready field, or the first ready one; null until the tracks have loaded. */
  readonly current = computed<Track | null>(() => {
    const ready = this.list().filter(t => t.status === 'ready');
    return ready.find(t => t.id === this.stored()) ?? ready[0] ?? null;
  });
  /**
   * The id sent as `?track=`. Before the tracks load, a stored choice maps to the default ready
   * field (an unknown or coming-soon id would be a 400); undefined when nothing is chosen.
   */
  readonly trackId = computed<string | undefined>(
    () => this.current()?.id ?? (this.stored() !== null ? DEFAULT_FIELD : undefined),
  );

  /** Loads the tracks once; completes (without throwing) even when the request fails. */
  load(): Observable<void> {
    this.load$ ??= this.api.getTracks().pipe(
      map(tracks => {
        this.list.set(tracks);
      }),
      catchError(() => {
        this.load$ = null; // allow a later retry
        return of(undefined);
      }),
      shareReplay(1),
    );
    return this.load$;
  }

  /** Whether the current field has a feature. Unknown (tracks not loaded) counts as yes. */
  has(feature: string): boolean {
    const track = this.current();
    return track ? track.features.includes(feature) : true;
  }

  /**
   * Stores the choice. The current page is kept when it still makes sense; a code tool the new
   * field lacks, or a section outside it, goes to the dashboard instead.
   */
  select(id: string): void {
    const tracks = this.list();
    if (tracks.length > 0 && !tracks.some(t => t.id === id && t.status === 'ready')) return;
    const changed = id !== this.trackId();
    try {
      localStorage.setItem(FIELD_STORAGE_KEY, id);
    } catch {
      // Storage can be unavailable (privacy mode); the choice then lasts for this session only.
    }
    this.stored.set(id);
    if (changed) this.keepOrLeavePage();
  }

  private keepOrLeavePage(): void {
    const url = this.router.url;
    const path = url.split(/[?#]/)[0];
    const gate = path === '/problems' || path.startsWith('/problems/') ? CODE_JUDGE : path === '/il' ? IL_EXPLORER : null;
    if (gate) {
      if (!this.has(gate)) void this.router.navigateByUrl('/');
      // Re-run route matching so a "not in this field" page becomes the real one.
      else void this.router.navigateByUrl(url, { onSameUrlNavigation: 'reload' });
      return;
    }
    const section = /^\/questions\/([^/]+)$/.exec(path)?.[1];
    if (section && section !== 'study') {
      const id = decodeURIComponent(section);
      this.api.getSections(this.trackId()).subscribe({
        next: sections => {
          if (!sections.some(s => s.id === id)) void this.router.navigateByUrl('/');
        },
        error: () => undefined,
      });
    }
  }
}
