const ACCENTS = new Set(['violet', 'orange', 'yellow', 'pink']);

/** CSS colour of a field accent (tracks.json `accent`), falling back to the theme accent. */
export function fieldAccent(accent: string | undefined): string {
  return accent && ACCENTS.has(accent) ? `var(--field-${accent})` : 'var(--accent)';
}

/** Soft (tinted background) variant of {@link fieldAccent}. */
export function fieldAccentSoft(accent: string | undefined): string {
  return accent && ACCENTS.has(accent) ? `var(--field-${accent}-soft)` : 'var(--accent-soft)';
}
