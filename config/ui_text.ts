// Every user-facing string in the app (and the launcher's console output).
// Grouped by area. Components import from here; nothing is hardcoded in components.
// Voice: plain verbs, sentence case, no filler. Errors say what happened and what to do.
import { APP_NAME } from './app_config';
import type { SectionId } from './ui_config';

export const APP_TEXT = {
  name: APP_NAME,
  skipToContent: 'Skip to content',
} as const;

// Sidebar + top bar.
export const NAV_TEXT = {
  ariaLabel: 'Sections',
  tabsLabel: (section: string) => `${section} views`,
  collapse: 'Collapse sidebar',
  expand: 'Expand sidebar',
  sections: {
    cleanUp: 'Clean up',
    speedUp: 'Speed up',
    settings: 'Settings',
  } satisfies Record<SectionId, string>,
} as const;

// Drive gauge at the bottom of the sidebar.
export const GAUGE_TEXT = {
  noData: 'Reading drive usage…',
  unavailable: 'Drive usage is unavailable right now',
  used: (used: string, total: string) => `${used} of ${total} used`,
  free: (free: string) => `${free} free`,
  ariaLabel: (drive: string, percent: number) => `Drive ${drive} is ${percent}% full`,
  openCleanUp: 'Open Clean up',
} as const;

interface TabCopy {
  label: string;
  emptyTitle: string;
  emptyBody: string;
}

// Section headers, tabs, and the empty state each tab shows until its feature is built.
export const SECTION_TEXT = {
  cleanUp: {
    title: 'Clean up',
    description: 'See what fills your drives and reclaim space without touching system files.',
    primaryAction: 'Scan',
    primaryActionUnavailable: 'Scanning is not connected yet.',
    tabs: {
      overview: {
        label: 'Overview',
        emptyTitle: 'Scan a drive to see where your space went',
        emptyBody:
          'The scan only reads. Nothing is moved or deleted until you review a list and confirm it.',
      },
      explore: {
        label: 'Explore',
        emptyTitle: 'Nothing to explore yet',
        emptyBody: 'After a scan, this shows your folders as a map sized by the space they use.',
      },
      'large-files': {
        label: 'Large files',
        emptyTitle: 'No files to list yet',
        emptyBody:
          'After a scan, the biggest files appear here. Filter them by size, type, age, and location.',
      },
    } satisfies Record<string, TabCopy>,
  },
  speedUp: {
    title: 'Speed up',
    description: 'Find what slows your computer down. Every change here can be undone.',
    tabs: {
      overview: {
        label: 'Overview',
        emptyTitle: 'System readings are not connected yet',
        emptyBody:
          'This will show live processor, memory, and disk readings, plus a short list of fixes worth making.',
      },
      startup: {
        label: 'Startup apps',
        emptyTitle: 'Startup apps are not connected yet',
        emptyBody:
          'This will list the apps that launch when you sign in, so you can turn off the ones you do not need.',
      },
      processes: {
        label: 'Processes',
        emptyTitle: 'Processes are not connected yet',
        emptyBody: 'This will show which running apps use the most processor time and memory.',
      },
    } satisfies Record<string, TabCopy>,
  },
  settings: {
    title: 'Settings',
    description: 'Choose how the app looks, what it scans, and what it must never touch.',
    tabs: {
      general: {
        label: 'General',
        emptyTitle: 'General settings are not connected yet',
        emptyBody: 'Theme, size units, and whether the browser opens when the app starts.',
      },
      scanning: {
        label: 'Scanning',
        emptyTitle: 'Scan settings are not connected yet',
        emptyBody:
          'Default locations, folders to skip, and what counts as a large file or an old download.',
      },
      safety: {
        label: 'Safety',
        emptyTitle: 'Safety settings are not connected yet',
        emptyBody: 'The locations the app never touches, plus folders you add yourself.',
      },
      activity: {
        label: 'Activity',
        emptyTitle: 'No activity yet',
        emptyBody: 'Everything the app changes is recorded here, with an undo where possible.',
      },
      about: {
        label: 'About',
        emptyTitle: APP_NAME,
        emptyBody: 'Version, where settings are stored, and resetting to defaults.',
      },
    } satisfies Record<string, TabCopy>,
  },
} as const;

// Safety ratings shown on every cleanup suggestion.
export const SAFETY_TEXT = {
  safe: { label: 'Safe', description: 'Rebuilt automatically when needed.' },
  review: { label: 'Review', description: 'Your own files. Check before removing.' },
  protected: { label: 'Protected', description: 'Needed by Windows or your apps. Never removed.' },
} as const;

// Shared component strings.
export const COMPONENT_TEXT = {
  confirm: { cancel: 'Cancel' },
  drawer: { close: 'Close' },
  toast: { dismiss: 'Dismiss', regionLabel: 'Notifications' },
  table: {
    search: 'Search',
    searchPlaceholder: 'Filter rows',
    selectAll: 'Select all rows',
    selectRow: 'Select row',
    sortAscending: 'Sorted ascending',
    sortDescending: 'Sorted descending',
    noRows: 'No rows match this filter.',
    rowCount: (shown: number, total: number) =>
      shown === total ? `${total} rows` : `${shown} of ${total} rows`,
    selected: (count: number) => `${count} selected`,
  },
  progress: (percent: number) => `${percent}% complete`,
} as const;

// Design preview page (hidden route, not in the sidebar).
export const PREVIEW_TEXT = {
  title: 'Design preview',
  description: 'Every shared component with sample data, for reviewing the look in both themes.',
  themeLabel: 'Theme',
  themes: { dark: 'Dark', light: 'Light' },
  sections: {
    buttons: 'Buttons',
    stats: 'Stat cards',
    safety: 'Safety ratings',
    sizes: 'Size bars',
    progress: 'Scan progress',
    gauge: 'Drive gauge',
    table: 'Data table',
    overlays: 'Dialogs, drawer, and toasts',
    empty: 'Empty state',
  },
  buttons: {
    primary: 'Move to Recycle Bin',
    secondary: 'Review items',
    ghost: 'Open folder',
    danger: 'End task',
    disabled: 'Scan',
  },
  openConfirm: 'Open confirm dialog',
  openDrawer: 'Open review drawer',
  showToast: 'Show toast',
  confirmTitle: 'Move 12 items to the Recycle Bin?',
  confirmBody:
    'This frees 3.1 GB. You can restore the items from the Recycle Bin if you change your mind.',
  confirmAction: 'Move to Recycle Bin',
  drawerTitle: 'Review safe items',
  drawerFooter: (size: string) => `Frees ${size}`,
  toastMessage: 'Moved 12 items to the Recycle Bin.',
  toastAction: 'Undo',
  toastUndone: 'Restored 12 items.',
  columns: {
    name: 'Name',
    location: 'Location',
    size: 'Size',
    modified: 'Last modified',
    safety: 'Safety',
  },
} as const;

// Ages ("3 days ago").
export const AGE_TEXT = {
  today: 'Today',
  days: (n: number) => (n === 1 ? '1 day ago' : `${n} days ago`),
  months: (n: number) => (n === 1 ? '1 month ago' : `${n} months ago`),
  years: (n: number) => (n === 1 ? '1 year ago' : `${n} years ago`),
} as const;

// Console messages printed by scripts/launch.ts.
export const LAUNCHER_TEXT = {
  building: 'Building the app (first run or code changed)…',
  buildFailed: 'Build failed. See the output above.',
  starting: (url: string) => `Starting ${APP_NAME} at ${url} …`,
  ready: (url: string) => `${APP_NAME} is running at ${url}  (press Ctrl+C to stop)`,
  portInUse: (port: number) =>
    `Port ${port} is already in use. Close the other program using it, or change APP_PORT in config/app_config.ts.`,
  timeout: 'The server did not start in time.',
  openFailed: (url: string) => `Could not open the browser automatically. Open ${url} manually.`,
} as const;

// Messages the local server returns in JSON errors. The UI shows them in toasts.
export const SERVER_TEXT = {
  forbidden: {
    'bad-host': 'Request refused: it was not addressed to this app.',
    'bad-origin': 'Request refused: it came from another website.',
    'cross-site': 'Request refused: it came from another website.',
    'missing-token': 'Request refused: the page is out of date. Reload it and try again.',
    'bad-token': 'Request refused: the page is out of date. Reload it and try again.',
  },
  invalidInput: 'The request was not valid.',
  invalidJson: 'The request body was not valid JSON.',
  internal: 'Something went wrong in the local server. Details are in its console window.',
  platformFailed: 'Windows did not return the requested information.',
} as const;

// Why the pathGuard refused to touch a path. Shown in cleanup results and the activity log.
export const GUARD_REASON_TEXT = {
  'invalid-path': 'Not a valid Windows path',
  'not-absolute': 'Not a full path',
  'network-path': 'Network and device paths are never cleaned',
  'drive-root': 'A whole drive is never cleaned',
  'system-location': 'Part of Windows or installed programs',
  'contains-protected': 'Contains protected system or personal folders',
  'profile-root': 'Your user folder itself is never cleaned',
  'other-user': 'Belongs to another user on this computer',
  'protected-name': 'Browser passwords, keys or other protected data',
  'protected-extension': 'A key or password file',
  'app-location': "Part of ComputerOptimizer's own files",
  'user-protected': 'Inside a folder you protected in Settings',
  'outside-allowed': 'Outside the scanned folders',
  'not-found': 'No longer exists',
  link: 'A shortcut link (junction or symlink) to somewhere else',
  unreadable: 'Windows would not let the app read it',
} as const;
