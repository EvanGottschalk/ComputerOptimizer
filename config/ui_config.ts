// Design system ("cleanroom") and layout configuration.
//
// How it is consumed: src/lib/themeVars.ts turns THEMES + TOKENS into CSS custom properties
// (prefixed with CSS_VAR_PREFIX). src/app/layout.tsx injects them as a <style> block:
//   :root { layout/type tokens }   [data-theme="dark"] { colours }   [data-theme="light"] { colours }
// src/app/globals.css maps those variables onto Tailwind tokens (bg-panel, text-muted, ...).
//
// Convention: Tailwind's built-in scale utilities (p-4, gap-2, text-sm) may be used in components.
// Any CUSTOM value (colour, width, radius, font, duration) must come from this file.

export const CSS_VAR_PREFIX = '--co-';

export type ThemeName = 'dark' | 'light';

// Dark is the default theme (Plan 1, §6).
export const DEFAULT_THEME: ThemeName = 'dark';

// Attribute on <html> that records the active theme.
export const THEME_ATTRIBUTE = 'data-theme';

// Every theme must define the same keys. camelCase keys become kebab-case CSS vars
// (e.g. textMuted -> --co-text-muted).
export const THEMES = {
  // "Cleanroom at night": blue-slate (not near-black), UV-lamp periwinkle accent.
  dark: {
    background: '#121821',
    backgroundRaised: '#161D27', // Sidebar / header strip.
    panel: '#19212D',
    panelHover: '#1E2836',
    line: '#263244', // 1px borders + dividers.
    lineStrong: '#34435A',
    text: '#E7ECF3',
    // Muted and faint both reach WCAG AA (4.5:1) on every dark surface, including hover.
    textMuted: '#A3AEC0',
    textFaint: '#8693A9',
    accent: '#A99BFF', // UV-lamp periwinkle: primary actions, focus, active nav.
    accentHover: '#BCB1FF',
    accentInk: '#16122E', // Text on top of the accent colour.
    accentSoft: 'rgba(169, 155, 255, 0.14)',
    safe: '#6FD6A4',
    safeSoft: 'rgba(111, 214, 164, 0.14)',
    review: '#F0C462',
    reviewSoft: 'rgba(240, 196, 98, 0.14)',
    protected: '#8FA3BD',
    protectedSoft: 'rgba(143, 163, 189, 0.16)',
    danger: '#FF8A8A',
    dangerSoft: 'rgba(255, 138, 138, 0.14)',
    // Thin-film "silicon wafer" iridescence. Used ONLY on the drive gauge + scan progress.
    filmA: '#7DE2D1',
    filmB: '#A99BFF',
    filmC: '#F7A8D8',
    scrim: 'rgba(6, 9, 14, 0.62)', // Behind dialogs/drawers.
  },
  // "Cleanroom white": cool off-white with the same structure.
  light: {
    background: '#EEF1F5',
    backgroundRaised: '#E6EAF0',
    panel: '#FFFFFF',
    panelHover: '#F6F8FB',
    line: '#DCE2EA',
    lineStrong: '#C3CCD8',
    text: '#162030',
    // Muted and faint both reach WCAG AA (4.5:1) on every light surface.
    textMuted: '#46526A',
    textFaint: '#58657B',
    accent: '#5B4BDB',
    accentHover: '#4B3BC9',
    accentInk: '#FFFFFF',
    accentSoft: 'rgba(91, 75, 219, 0.10)',
    // Deep enough for small text (WCAG AA 4.5:1) on their own soft tint over any light surface.
    safe: '#0F6A45',
    safeSoft: 'rgba(15, 106, 69, 0.12)',
    review: '#7A5200',
    reviewSoft: 'rgba(122, 82, 0, 0.12)',
    protected: '#4A5C75',
    protectedSoft: 'rgba(74, 92, 117, 0.12)',
    danger: '#A82A2A',
    dangerSoft: 'rgba(168, 42, 42, 0.10)',
    filmA: '#2FB8A4',
    filmB: '#6E5CE6',
    filmC: '#E27BB9',
    scrim: 'rgba(22, 32, 48, 0.36)',
  },
} as const satisfies Record<ThemeName, Record<string, string>>;

export type ThemeTokens = { [K in keyof (typeof THEMES)['dark']]: string };

// Theme-independent tokens, emitted on :root.
export const TOKENS = {
  // Typography. Archivo Variable is bundled locally (@fontsource-variable/archivo, wdth axis),
  // so the app works offline. Titles use the font's expanded width; body uses normal width.
  fontSans: "'Archivo Variable', 'Segoe UI', system-ui, sans-serif",
  fontMono: "'Cascadia Code', Consolas, ui-monospace, monospace", // File paths only.
  titleStretch: '125%',
  titleWeight: '620',
  titleSize: '2.375rem',
  titleTracking: '-0.015em',
  headingStretch: '112%',
  // Radii follow hierarchy rather than one value everywhere.
  radiusPanel: '14px',
  radiusControl: '8px',
  radiusChip: '999px',
  // Layout.
  sidebarWidth: '248px',
  sidebarRail: '76px',
  topbarHeight: '60px',
  contentMaxWidth: '1180px',
  drawerWidth: '460px',
  dialogWidth: '28rem',
  // Motion. Reduced-motion users get 0ms via globals.css.
  durationFast: '140ms',
  durationBase: '240ms',
  durationGauge: '1100ms', // The one orchestrated moment: the drive gauge filling on load.
  easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

// Responsive breakpoints (px). These equal Tailwind's defaults (sm, lg), which components use
// directly as `sm:` / `lg:` variants: < sm = top bar, sm..lg = icon rail, >= lg = full sidebar.
export const BREAKPOINTS = { sm: 640, lg: 1024 } as const;

// Sidebar behaviour.
export const SIDEBAR = {
  collapsedStorageKey: 'co-sidebar-collapsed', // localStorage key for the collapse toggle.
  changeEvent: 'co-sidebar-change', // Window event fired when the toggle changes in this tab.
  // Gauge colour thresholds (fraction of the drive used).
  gaugeWarnAt: 0.85,
  gaugeCriticalAt: 0.95,
} as const;

// App sections, in sidebar order. `icon` keys map to icons in src/components/ui/icons.ts.
// Tab ids double as the `?tab=` URL value.
export const SECTIONS = {
  cleanUp: {
    href: '/clean-up',
    icon: 'cleanUp',
    tabs: ['overview', 'explore', 'large-files'],
  },
  speedUp: {
    href: '/speed-up',
    icon: 'speedUp',
    tabs: ['overview', 'startup', 'processes'],
  },
  settings: {
    href: '/settings',
    icon: 'settings',
    tabs: ['general', 'scanning', 'safety', 'activity', 'about'],
  },
} as const;

export type SectionId = keyof typeof SECTIONS;
export type TabId<S extends SectionId> = (typeof SECTIONS)[S]['tabs'][number];

// Where "/" sends the user.
export const HOME_SECTION: SectionId = 'cleanUp';

// Query-string key used for tabs.
export const TAB_QUERY_KEY = 'tab';

// Hidden route that shows every component with sample data, for design review.
export const PREVIEW_ROUTE = '/preview';

// Size formatting. 'decimal' = GB (1000-based, matches Windows' drive labels on disk boxes);
// 'binary' = GiB (1024-based, matches what File Explorer actually shows). Settings will let
// the user pick from Phase 5.
export const SIZE_UNITS = {
  default: 'binary' as 'binary' | 'decimal',
  decimal: { base: 1000, labels: ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] },
  // Windows labels 1024-based sizes as KB/MB/GB, so we do too (users compare with Explorer).
  binary: { base: 1024, labels: ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] },
  maxFractionDigits: 1,
} as const;

// Toasts.
export const TOAST = {
  durationMs: 6000, // Auto-dismiss after this long (paused while hovered/focused).
  max: 3, // Oldest toasts are dropped beyond this.
} as const;

// Data tables.
export const DATA_TABLE = {
  rowHeight: 44, // px; used by the virtualizer's size estimate.
  overscan: 8,
  defaultHeight: 420, // px; scroll viewport height when the caller does not set one.
} as const;

// Icons (lucide-react). Sizes in px.
export const ICON = {
  sizes: { sm: 14, md: 18, lg: 22 },
  strokeWidth: 1.75,
} as const;

// Progress ring geometry.
export const PROGRESS_RING = {
  size: 44,
  stroke: 4,
  // Share of the ring drawn (in %) when progress is unknown.
  indeterminateArc: 25,
} as const;

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

// Settings screens (src/components/settings).
export const SETTINGS_UI = {
  activityPageSize: 50,
  activityTimeFormat: { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' },
} as const;

// Speed up screens (src/components/speedup).
export const SPEEDUP_UI = {
  // Icon per Quick win (keys of ICONS in src/components/ui/icons.tsx).
  quickWinIcons: {
    restart: 'clock',
    lowDisk: 'drive',
    safeCleanup: 'cleanUp',
    startupApps: 'speedUp',
    heavyProcess: 'warning',
    powerSaver: 'speedUp',
  },
  startupGrid: 'minmax(10rem,1.4fr) minmax(8rem,1fr) minmax(12rem,2fr) 9rem 7.5rem',
  processesGrid: 'minmax(10rem,2fr) 6.5rem 6.5rem 7rem 8rem',
  tableHeight: 560,
} as const;

// Clean up screens (src/components/cleanup).
export const CLEANUP_UI = {
  // Icon per category card (keys of ICONS in src/components/ui/icons.tsx).
  categoryIcons: {
    temp: 'clock',
    browserCache: 'globe',
    appCache: 'boxes',
    installers: 'archive',
    oldDownloads: 'download',
    largeFiles: 'largeFile',
    recycleBin: 'trash',
  },
  // URL query key for the Large files "in folder" filter (set from Explore).
  locationQueryKey: 'in',
  // ?review=safe opens the "Review safe items" panel as soon as suggestions load
  // (used by Speed up's Quick wins).
  reviewQueryKey: 'review',
  reviewSafeValue: 'safe',
  // Large files filters.
  sizeOptions: [0, 100 * MIB, 500 * MIB, 1 * GIB, 5 * GIB],
  // Days for the "not used for …" filter (labels in CLEANUP_TEXT.largeFiles.ageLabels).
  ageOptionsDays: [30, 90, 365, 730],
  largeFilesTableHeight: 520,
  largeFilesGrid: 'minmax(12rem,2fr) minmax(10rem,2fr) 6.5rem 6rem 8rem 7.5rem',
  // Explore map: rectangles smaller than this (px) get no label.
  treemapLabelMinWidth: 72,
  treemapLabelMinHeight: 34,
  treemapHeight: 420,
  treemapGap: 2,
  // The drawer renders long lists in chunks of this many rows.
  reviewListPage: 400,
  // Progress ring sizes (px): in the section header, and in the progress panel.
  headerRingSize: 36,
  panelRingSize: 88,
  // How the "Scanned …" time is written.
  scannedAtFormat: { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' },
} as const;
