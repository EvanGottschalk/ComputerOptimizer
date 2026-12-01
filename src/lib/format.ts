import { SIZE_UNITS } from '@config/ui_config';
import { AGE_TEXT } from '@config/ui_text';

export type SizeUnits = 'binary' | 'decimal';

// The user's choice (Settings › General), set by the SettingsProvider.
let currentUnits: SizeUnits = SIZE_UNITS.default;
export function setSizeUnits(units: SizeUnits): void {
  currentUnits = units;
}

/** 1536 -> "1.5 KB" (binary) / "1.5 KB" from 1500 (decimal). Negative/NaN treated as 0. */
export function formatBytes(bytes: number, units: SizeUnits = currentUnits): string {
  const { base, labels } = SIZE_UNITS[units];
  let value = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  let i = 0;
  while (value >= base && i < labels.length - 1) {
    value /= base;
    i++;
  }
  const digits = i === 0 || value >= 100 ? 0 : SIZE_UNITS.maxFractionDigits;
  const text = value.toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  });
  return `${text} ${labels[i]}`;
}

/** 0.6234 -> 62 (whole percent, clamped to 0..100). */
export function toPercent(fraction: number): number {
  if (!Number.isFinite(fraction)) return 0;
  return Math.round(Math.min(1, Math.max(0, fraction)) * 100);
}

/** 1234567 -> "1,234,567" (in the user's locale). */
export function formatCount(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString();
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days between a timestamp (ms) and now. Unknown (0) counts as very old. */
export function daysSince(ms: number, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - ms) / DAY_MS));
}

/** Age in days -> "Today" / "3 days ago" / "4 months ago" / "2 years ago". */
export function formatAge(days: number): string {
  const d = Math.max(0, Math.floor(days));
  if (d === 0) return AGE_TEXT.today;
  if (d < 31) return AGE_TEXT.days(d);
  if (d < 365) return AGE_TEXT.months(Math.floor(d / 30.44));
  return AGE_TEXT.years(Math.floor(d / 365.25));
}
