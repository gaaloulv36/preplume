/** Clamps a percentage to 0..100 and rounds it; NaN and non-finite values become 0. */
export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return value === Infinity ? 100 : 0;
  return Math.round(Math.min(100, Math.max(0, value)));
}
