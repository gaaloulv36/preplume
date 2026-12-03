import { DOCUMENT } from '@angular/common';
import { Injectable, Signal, inject, signal } from '@angular/core';

export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'theme';

/**
 * Owns the colour theme: `data-theme` on <html> drives every token in styles.scss.
 * Resolution order on start-up: stored choice → prefers-color-scheme → dark.
 * Only an explicit toggle is persisted, so an untouched app keeps following the OS.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly current = signal<Theme>(this.initial());

  readonly theme: Signal<Theme> = this.current.asReadonly();

  constructor() {
    this.apply(this.current());
  }

  toggle(): void {
    const next: Theme = this.current() === 'dark' ? 'light' : 'dark';
    this.current.set(next);
    this.apply(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (privacy mode); the choice then lasts for this session only.
    }
  }

  private initial(): Theme {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      stored = null;
    }
    if (stored === 'dark' || stored === 'light') return stored;
    const view = this.doc.defaultView;
    if (typeof view?.matchMedia === 'function' && view.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  }

  private apply(theme: Theme): void {
    this.doc.documentElement.dataset['theme'] = theme;
  }
}
