import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

function mockPrefersLight(matches: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes('light') ? matches : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe('ThemeService', () => {
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
    TestBed.resetTestingModule();
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    localStorage.clear();
  });

  it('defaults to dark when nothing is stored and no preference is expressed', () => {
    mockPrefersLight(false);
    const theme = TestBed.inject(ThemeService);
    expect(theme.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  it('defaults to dark when matchMedia is unavailable', () => {
    (window as unknown as { matchMedia?: unknown }).matchMedia = undefined;
    const theme = TestBed.inject(ThemeService);
    expect(theme.theme()).toBe('dark');
  });

  it('honours a stored light choice over the system preference', () => {
    mockPrefersLight(false);
    localStorage.setItem('theme', 'light');
    const theme = TestBed.inject(ThemeService);
    expect(theme.theme()).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('follows prefers-color-scheme: light when nothing is stored', () => {
    mockPrefersLight(true);
    const theme = TestBed.inject(ThemeService);
    expect(theme.theme()).toBe('light');
    expect(localStorage.getItem('theme')).toBeNull();
  });

  it('ignores an invalid stored value', () => {
    mockPrefersLight(false);
    localStorage.setItem('theme', 'neon');
    expect(TestBed.inject(ThemeService).theme()).toBe('dark');
  });

  it('toggle flips the theme, updates <html> and persists the choice', () => {
    mockPrefersLight(false);
    const theme = TestBed.inject(ThemeService);
    theme.toggle();
    expect(theme.theme()).toBe('light');
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
    theme.toggle();
    expect(theme.theme()).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
  });
});
