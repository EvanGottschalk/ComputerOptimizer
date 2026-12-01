import { describe, expect, it } from 'vitest';
import { resolveTab, sectionForPath } from '@/lib/sections';

describe('resolveTab', () => {
  it('accepts a tab that belongs to the section', () => {
    expect(resolveTab('cleanUp', 'large-files')).toBe('large-files');
    expect(resolveTab('settings', 'activity')).toBe('activity');
  });

  it('falls back to the first tab for unknown, missing, or foreign tabs', () => {
    expect(resolveTab('cleanUp', undefined)).toBe('overview');
    expect(resolveTab('cleanUp', 'nonsense')).toBe('overview');
    expect(resolveTab('speedUp', 'activity')).toBe('overview');
    expect(resolveTab('settings', 42)).toBe('general');
  });

  it('uses the first value when the query repeats', () => {
    expect(resolveTab('speedUp', ['startup', 'processes'])).toBe('startup');
  });
});

describe('sectionForPath', () => {
  it('matches section routes and their children only', () => {
    expect(sectionForPath('/clean-up')).toBe('cleanUp');
    expect(sectionForPath('/speed-up/anything')).toBe('speedUp');
    expect(sectionForPath('/settings')).toBe('settings');
    expect(sectionForPath('/clean-upx')).toBeNull();
    expect(sectionForPath('/preview')).toBeNull();
  });
});
