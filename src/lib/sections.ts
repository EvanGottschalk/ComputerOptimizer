import { SECTIONS, type SectionId, type TabId } from '@config/ui_config';

/** Returns the requested tab if it belongs to the section, else the section's first tab. */
export function resolveTab<S extends SectionId>(section: S, requested: unknown): TabId<S> {
  const tabs = SECTIONS[section].tabs as readonly string[];
  const value = Array.isArray(requested) ? requested[0] : requested;
  return (typeof value === 'string' && tabs.includes(value) ? value : tabs[0]) as TabId<S>;
}

/** Section whose href matches the start of `pathname`, if any. */
export function sectionForPath(pathname: string): SectionId | null {
  for (const [id, s] of Object.entries(SECTIONS) as Array<
    [SectionId, (typeof SECTIONS)[SectionId]]
  >) {
    if (pathname === s.href || pathname.startsWith(`${s.href}/`)) return id;
  }
  return null;
}
