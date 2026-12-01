import { describe, expect, it } from 'vitest';
import { formatAge, formatBytes, toPercent } from '@/lib/format';

describe('formatBytes', () => {
  it('uses 1024-based units by default, labelled like Windows', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1024 ** 3 * 14.2)).toBe('14.2 GB');
  });

  it('drops decimals at 100 and above', () => {
    expect(formatBytes(1024 ** 3 * 402.4)).toBe('402 GB');
  });

  it('supports 1000-based units', () => {
    expect(formatBytes(1500, 'decimal')).toBe('1.5 KB');
  });

  it('treats invalid input as zero', () => {
    expect(formatBytes(-5)).toBe('0 B');
    expect(formatBytes(Number.NaN)).toBe('0 B');
  });
});

describe('toPercent', () => {
  it('rounds and clamps', () => {
    expect(toPercent(0.6234)).toBe(62);
    expect(toPercent(1.4)).toBe(100);
    expect(toPercent(-1)).toBe(0);
    expect(toPercent(Number.NaN)).toBe(0);
  });
});

describe('formatAge', () => {
  it('chooses a sensible unit', () => {
    expect(formatAge(0)).toBe('Today');
    expect(formatAge(1)).toBe('1 day ago');
    expect(formatAge(12)).toBe('12 days ago');
    expect(formatAge(92)).toBe('3 months ago');
    expect(formatAge(400)).toBe('1 year ago');
    expect(formatAge(800)).toBe('2 years ago');
  });
});
