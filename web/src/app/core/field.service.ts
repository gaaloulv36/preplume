import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, Observable, catchError, forkJoin, map, of, shareReplay } from 'rxjs';
import { ApiService } from './api.service';
import { Track } from './api.models';
import { AuthService } from './auth.service';

/** localStorage key of the chosen field (track) id, in builds without login only. */
export const FIELD_STORAGE_KEY = 'preplume:field';
/** Track features that gate pages and navigation. */
export const CODE_JUDGE = 'codeJudge';
export const IL_EXPLORER = 'ilExplorer';

function readStored(): string | null {
  try {
    return localStorage.getItem(FIELD_STORAGE_KEY);
  } catch {
    return null;
  }
}

function storeLocally(id: string): void {
  try {
    localStorage.setItem(FIELD_STORAGE_KEY, id);
  } catch {
    // Storage can be unavailable (privacy mode); the choice then lasts for this session only.
  }
}

/**
 * The selected field (internally a track). The choice is saved to the user's account; without login
 * (the demo) it lives in localStorage. An unknown or not-ready stored id falls back to the first
 * ready field once the tracks are loaded.
 * Tracks load on demand (`load()`): the shell, the picker and the feature guard ask for them.
 *
 * Start-up: until /api/tracks answers, `trackId` is null and pages send no field-scoped request,
 * so a stale or not-yet-validated id never goes out and one field never flashes another's data.
 */
@Injectable({ providedIn: 'root' })
export class FieldService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  private readonly stored = signal<string | null>(this.auth.required ? null : readStored());
  private readonly list = signal<Track[]>([]);
  private readonly loaded = signal(false);
  private readonly loadFailed = signal(false);
  private load$: Observable<void> | null = null;

  readonly tracks: Signal<Track[]> = this.list.asReadonly();
  /** True once the tracks have loaded. */
  readonly ready: Signal<boolean> = this.loaded.asReadonly();
  /** True when the last attempt to load the tracks failed (a later `load()` retries). */
  readonly failed: Signal<boolean> = this.loadFailed.asReadonly();
  /** Whether the user picked a field before (the first-run picker shows until then). With login, known after `load()`. */
  readonly hasChosen = computed(() => this.stored() !== null);
  /** The selected ready field, or the first ready one; null until the tracks have loaded. */
  readonly current = computed<Track | null>(() => {
    const ready = this.list().filter(t => t.status === 'ready');
    return ready.find(t => t.id === this.stored()) ?? ready[0] ?? null;
  });
  /**
   * The id sent as `?track=`: null until the tracks have loaded, then the stored field when it is
   * ready, else the first ready one. Pages wait for a non-null value before loading field data.
   */
  readonly trackId = computed<string | null>(() => (this.loaded() ? (this.current()?.id ?? null) : null));

  /** Loads the tracks and the user's saved choice once; completes (without throwing) even when the request fails. */
  load(): Observable<void> {
    const choice$ = this.auth.required ? this.api.getSettings().pipe(map(s => s.fieldId)) : of(this.stored());
    this.load$ ??= forkJoin([this.api.getTracks(), choice$]).pipe(
      map(([tracks, choice]) => {
        this.stored.set(choice);
        this.list.set(tracks);
        this.loaded.set(true);
        this.loadFailed.set(false);
      }),
      catchError(() => {
        this.load$ = null; // allow a later retry
        this.loadFailed.set(true);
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
   * field lacks, or a section outside it, goes to the dashboard instead. The field changes once the
   * choice is saved; the result errors, and nothing changes, when saving fails.
   */
  select(id: string): Observable<void> {
    const tracks = this.list();
    if (tracks.length > 0 && !tracks.some(t => t.id === id && t.status === 'ready')) return EMPTY;
    const saved$: Observable<unknown> = this.auth.required ? this.api.saveSettings({ fieldId: id }) : of(storeLocally(id));
    const done$ = saved$.pipe(
      map(() => {
        const changed = id !== this.trackId();
        this.stored.set(id);
        if (changed) this.keepOrLeavePage();
      }),
      shareReplay(1),
    );
    done$.subscribe({ error: () => undefined }); // saves even when the caller does not wait
    return done$;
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
    const track = this.trackId();
    if (section && section !== 'study' && track) {
      const id = decodeURIComponent(section);
      this.api.getSections(track).subscribe({
        next: sections => {
          if (!sections.some(s => s.id === id)) void this.router.navigateByUrl('/');
        },
        error: () => undefined,
      });
    }
  }
}
