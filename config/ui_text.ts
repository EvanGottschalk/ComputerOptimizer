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
  // Read aloud around the visible "C: 83%".
  srDrive: 'Drive',
  srFull: 'full',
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
    description:
      'Find what slows your computer down. Changes here can be undone, except closing a running app.',
    tabs: {
      overview: {
        label: 'Overview',
        emptyTitle: 'System readings are unavailable right now',
        emptyBody: 'Windows did not answer. Readings retry on their own every few seconds.',
      },
      startup: {
        label: 'Startup apps',
        emptyTitle: 'Startup apps could not be read',
        emptyBody: 'Windows did not return the list. Try again in a moment.',
      },
      processes: {
        label: 'Processes',
        emptyTitle: 'Running apps could not be read',
        emptyBody: 'Windows did not return the list. It retries on its own every few seconds.',
      },
    } satisfies Record<string, TabCopy>,
  },
  settings: {
    title: 'Settings',
    description: 'Choose how the app looks, what it scans, and what it must never touch.',
    tabs: {
      general: {
        label: 'General',
        emptyTitle: 'General settings',
        emptyBody: 'Theme, size units, and whether the browser opens when the app starts.',
      },
      scanning: {
        label: 'Scanning',
        emptyTitle: 'Scan settings',
        emptyBody:
          'Default locations, folders to skip, and what counts as a large file or an old download.',
      },
      safety: {
        label: 'Safety',
        emptyTitle: 'Safety settings',
        emptyBody: 'The locations the app never touches, plus folders you add yourself.',
      },
      activity: {
        label: 'Activity',
        emptyTitle: 'The activity history could not be read',
        emptyBody: 'Try again in a moment.',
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
  confirm: {
    cancel: 'Cancel',
    typeToConfirm: (word: string) => `To confirm, type "${word}"`,
  },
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
  progressUnknown: 'In progress',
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
  changeRefused: {
    'not-found': 'That item no longer exists. The list has been refreshed.',
    'admin-required': 'Changing this needs administrator rights, which this app does not use.',
    unchanged: 'It is already set that way.',
    'not-undoable': 'This change cannot be undone.',
    'already-undone': 'This change was already undone.',
  },
  processRefused: {
    'not-allowed': 'The app does not end this process: Windows or other apps need it.',
    gone: 'That process has already closed.',
    failed: 'Windows did not let the app end this process.',
  },
  badFolder: {
    'not-a-path': (folder: string) =>
      `"${folder}" is not a full folder path on this computer (for example C:\\Users\\You\\Videos).`,
    'not-found': (folder: string) => `"${folder}" does not exist or is not a folder.`,
  },
  scanNotFound: 'That scan is no longer available. Start a new scan.',
  scanNotReady: 'The scan has not finished yet.',
  scanNotRunning: 'That scan has already finished, so it cannot be paused or resumed.',
  badRoot: (root: string) => `"${root}" is not a folder on this computer that can be scanned.`,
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
  // Reasons from the Recycle Bin step (not the guard).
  duplicate: 'Listed twice; moved once',
  'still-present': 'Windows left it in place',
} as const;

// The Clean up section (Phase 3).
export const CLEANUP_TEXT = {
  scan: {
    start: 'Scan',
    rescan: 'Scan again',
    cancel: 'Cancel scan',
    pause: 'Pause',
    resume: 'Resume',
    paused: 'Paused',
    pausedNote: 'The scan is paused. Resume it to carry on from where it stopped.',
    rootLabel: 'What to scan',
    defaultRoot: 'Your user folder',
    driveRoot: (mount: string, label: string) => (label ? `${label} (${mount})` : `Drive ${mount}`),
    starting: 'Starting…',
    running: 'Scanning',
    progress: (files: string, size: string) => `${files} files, ${size}`,
    current: 'Reading',
    cancelled: 'The scan was cancelled. Nothing was changed.',
    failed: 'The scan stopped because of an error.',
    errors: (n: string) => `${n} folders could not be read and were skipped.`,
    readOnly: 'Scanning only reads. Nothing changes until you review a list and confirm it.',
    finishedAt: (when: string) => `Scanned ${when}`,
    scannedWhat: (files: string, size: string) => `${files} files, ${size} in total`,
  },
  overview: {
    headline: (size: string) => `${size} can be freed safely`,
    headlineNone: 'Nothing needs clearing right now',
    reviewMore: (size: string) => `Up to ${size} more in your own files, if you choose.`,
    reviewSafe: 'Review safe items',
    drivesTitle: 'Drives',
    driveUsed: (used: string, total: string) => `${used} of ${total} used`,
    driveFree: (free: string) => `${free} free`,
    categoriesTitle: 'What can be cleaned',
    items: (n: string) => (n === '1' ? '1 item' : `${n} items`),
    review: 'Review',
    openLargeFiles: 'Open Large files',
    nothingHere: 'Nothing found',
    stale: 'Scan settings changed since this scan. Scan again to apply them.',
    unknownSize: 'Unknown',
  },
  categories: {
    temp: {
      title: 'Temporary files',
      body: 'Leftovers apps were meant to delete. Only items untouched for a day are included.',
    },
    browserCache: {
      title: 'Browser caches',
      body: 'Copies of web pages and scripts. Browsers download them again when needed. Passwords, cookies and history are never included.',
    },
    appCache: {
      title: 'App caches and crash reports',
      body: 'Download caches and crash dumps that apps rebuild or no longer need.',
    },
    installers: {
      title: 'Installers and archives',
      body: 'Setup files, zips and disk images in Downloads and on the Desktop.',
    },
    oldDownloads: {
      title: 'Old downloads',
      body: 'Files in Downloads you have not opened or changed in a while.',
    },
    largeFiles: {
      title: 'Large files',
      body: 'Your biggest files. Check each one before removing it.',
    },
    recycleBin: {
      title: 'Recycle Bin',
      body: 'Files already deleted. Empty the Recycle Bin from your desktop to free this space.',
    },
  },
  review: {
    titleSafe: 'Review safe items',
    titleCategory: (category: string) => `Review: ${category}`,
    titleSelection: 'Review selected files',
    description:
      'Everything here goes to the Recycle Bin, so you can restore it from there. Safe items are ticked for you; your own files are not.',
    selectAll: 'Select all',
    selectNone: 'Select none',
    selected: (n: string, size: string) => `${n} selected, ${size}`,
    folderFiles: (n: string) => (n === '1' ? 'Folder, 1 file' : `Folder, ${n} files`),
    showMore: (n: string) => `Show ${n} more`,
    selectItem: (name: string) => `Select ${name}`,
    lastUsed: (age: string) => `Last used ${age.toLowerCase()}`,
    move: 'Move to Recycle Bin',
    moving: 'Moving…',
    browserHint: 'Close your browsers first, or files they are using will be skipped.',
    confirmTitle: (n: string) =>
      n === '1' ? 'Move 1 item to the Recycle Bin?' : `Move ${n} items to the Recycle Bin?`,
    confirmBody: (size: string) =>
      `This frees about ${size}. You can restore anything from the Recycle Bin if you change your mind.`,
    // The word typed to confirm in strict mode (Settings › Safety).
    confirmWord: 'move',
    confirmReview: (n: string) =>
      n === '1'
        ? 'This includes 1 of your own files. Make sure you no longer need it.'
        : `This includes ${n} of your own files. Make sure you no longer need them.`,
    resultTitle: 'Done',
    resultFreed: (size: string) => `${size} moved to the Recycle Bin`,
    resultNone: 'Nothing was moved',
    outcomes: {
      moved: 'Moved',
      'in-use': 'In use, skipped',
      blocked: 'Protected, skipped',
      missing: 'Already gone',
      failed: 'Could not be moved',
    },
    notMovedTitle: 'Not moved',
    seeActivity: 'See activity',
    close: 'Done',
    toast: (n: string, size: string) =>
      n === '1'
        ? `Moved 1 item (${size}) to the Recycle Bin.`
        : `Moved ${n} items (${size}) to the Recycle Bin.`,
    failed: 'The items could not be moved.',
  },
  explore: {
    mapLabel: (folder: string) => `Map of ${folder} by size`,
    listLabel: 'Contents by size',
    rest: 'Smaller items',
    files: (n: string) => (n === '1' ? '1 file' : `${n} files`),
    skipped: {
      system: 'Not scanned: system folder',
      excluded: 'Not scanned: excluded in Settings',
      denied: 'Not scanned: Windows denied access',
    },
    showLargest: 'Show the largest files here',
    allRoots: 'Scanned folders',
    open: (name: string) => `Open ${name}`,
    openPrefix: 'Open',
  },
  largeFiles: {
    tableLabel: 'Largest files',
    filters: 'Filters',
    minSize: 'Size',
    type: 'Type',
    age: 'Last used',
    safety: 'Safety',
    location: 'In folder',
    clearLocation: 'Show all folders',
    any: 'Any',
    sizeAtLeast: (size: string) => `${size} or more`,
    unusedFor: (days: number) =>
      `Not used for ${
        (
          { 30: '30 days', 90: '3 months', 365: 'a year', 730: '2 years' } as Record<number, string>
        )[days] ?? `${days} days`
      }`,
    groups: {
      video: 'Video',
      images: 'Images',
      audio: 'Audio',
      installers: 'Installers',
      archives: 'Archives',
      diskImages: 'Disk images',
      documents: 'Documents',
      other: 'Other',
    },
    columns: {
      name: 'Name',
      folder: 'Folder',
      type: 'Type',
      size: 'Size',
      used: 'Last used',
      safety: 'Safety',
    },
    reviewSelected: 'Review selected',
    selectionHint: 'Select files to review them. Protected files cannot be selected.',
    listLimit: (n: string, size: string) => `Showing the ${n} biggest files of ${size} or more.`,
  },
} as const;

// Error and not-found screens.
export const ERROR_PAGE_TEXT = {
  errorTitle: 'This screen ran into a problem',
  errorBody:
    'Nothing on your computer was changed. Try again; if it keeps happening, restart the app with npm start.',
  retry: 'Try again',
  notFoundTitle: 'There is no page here',
  notFoundBody: 'The address may be mistyped, or the page may have moved.',
  home: 'Go to Clean up',
} as const;

// The Settings section (Phase 5).
export const SETTINGS_TEXT = {
  saved: 'Saved.',
  saving: 'Saving…',
  general: {
    theme: {
      label: 'Theme',
      description: 'How the app looks.',
      options: { dark: 'Dark', light: 'Light', system: 'Match Windows' },
    },
    sizeUnits: {
      label: 'Size units',
      description: 'Windows counts 1 GB as 1,024 MB. Drive makers count it as 1,000 MB.',
      options: { binary: 'Like Windows (1,024)', decimal: 'Like drive makers (1,000)' },
    },
    autoOpen: {
      label: 'Open the browser when the app starts',
      description: 'Takes effect the next time you run npm start.',
    },
  },
  scanning: {
    roots: {
      label: 'What to scan by default',
      description: 'Leave empty to scan your user folder.',
      empty: 'Your user folder',
    },
    excluded: {
      label: 'Folders to skip',
      description: 'Never read while scanning, and never suggested for cleaning.',
      empty: 'None',
    },
    largeFile: {
      label: 'Large file size',
      description: 'Files at least this big count as large files.',
      unit: 'MB',
    },
    oldDownload: {
      label: 'Old download age',
      description: 'Downloads not opened or changed for this long count as old.',
      unit: 'days',
    },
    staleNote: 'Changes apply to the next scan. Clean up shows a reminder until you scan again.',
  },
  safety: {
    protected: {
      label: 'Your protected folders',
      description: 'Nothing inside these folders is ever moved, even if you select it.',
      empty: 'None yet',
    },
    strictness: {
      label: 'Confirmation',
      description: 'How carefully the app checks before moving your own files.',
      options: {
        standard: 'Standard: confirm with one click',
        strict: 'Strict: type a word to confirm your own files',
      },
    },
    builtIn: {
      label: 'Always protected',
      description: 'Built in and cannot be changed. The app never touches these.',
      locations: 'Locations',
      names: 'Names, anywhere',
      extensions: 'File types',
    },
  },
  folders: {
    add: 'Add',
    addLabel: (list: string) => `Add a folder to ${list}`,
    placeholder: 'C:\\Users\\You\\Videos\\Old',
    remove: (folder: string) => `Remove ${folder}`,
  },
  activity: {
    tableLabel: 'Activity',
    empty: 'Nothing has been changed yet. Every change the app makes will be listed here.',
    actions: {
      recycle: (n: string) =>
        n === '1' ? 'Moved 1 item to the Recycle Bin' : `Moved ${n} items to the Recycle Bin`,
      'startup-toggle': (name: string, detail?: string) =>
        detail === 'undo'
          ? `Undid the startup change for ${name}`
          : detail === 'enabled'
            ? `Turned on ${name} at startup`
            : `Turned off ${name} at startup`,
      'power-plan': (name: string, detail?: string) =>
        detail === 'undo' ? `Undid the switch to ${name}` : `Switched the power plan to ${name}`,
      'process-end': (name: string) => `Ended ${name}`,
      'settings-reset': () => 'Reset settings to defaults',
    },
    outcomes: {
      done: 'Done',
      partial: 'Partly done',
      skipped: 'Skipped',
      blocked: 'Blocked',
      failed: 'Failed',
    },
    freed: (size: string) => `${size} freed`,
    undo: 'Undo',
    undone: 'Undone',
    details: 'Show items',
    hideDetails: 'Hide items',
    more: 'Show older',
    recycleNote: 'Moved files are in the Recycle Bin: restore them from there.',
  },
  about: {
    version: 'Version',
    dataDir: 'Settings and history are stored in',
    installDir: 'The app runs from',
    reset: 'Reset settings',
    resetDescription: 'Puts every setting back to its default. Your activity history is kept.',
    resetConfirmTitle: 'Reset all settings?',
    resetConfirmBody:
      'Theme, scan options and your protected folders go back to their defaults. Nothing on your computer is changed.',
    resetDone: 'Settings reset to defaults.',
  },
} as const;

// The Speed up section (Phase 4).
export const SPEEDUP_TEXT = {
  undo: 'Undo',
  undone: 'Change undone.',
  snapshot: {
    title: 'Right now',
    cpu: 'Processor',
    cpuHint: (cores: number) => `${cores} cores`,
    memory: 'Memory',
    memoryHint: (used: string, total: string) => `${used} of ${total} in use`,
    disk: 'Free on system drive',
    diskHint: (mount: string, total: string) => `${mount} has ${total} in total`,
    uptime: 'Running for',
    uptimeHint: 'Since the last restart',
    uptimeValue: (days: number, hours: number) =>
      days > 0 ? `${days} d ${hours} h` : `${hours} h`,
  },
  quickWins: {
    title: 'Worth doing',
    none: 'Nothing needs attention right now.',
    restart: {
      title: (days: number) => `Restart: running for ${days} days`,
      body: 'Restarting clears memory leaks and finishes pending updates. Save your work first.',
    },
    lowDisk: {
      title: (free: string) => `The system drive is nearly full (${free} free)`,
      body: 'Windows slows down when its drive is nearly full. Scan it to see what can go.',
      action: 'Open Clean up',
    },
    safeCleanup: {
      title: (size: string) => `${size} of safe-to-remove files`,
      body: 'Temporary files and caches from the last scan. They are rebuilt when needed.',
      action: 'Review safe items',
    },
    startupApps: {
      title: (n: number) => `${n} apps start with Windows`,
      body: 'Every app that starts with Windows makes sign-in slower. Turn off the ones you do not need.',
      action: 'Review startup apps',
    },
    heavyProcess: {
      title: (name: string) => `${name} is working hard`,
      body: 'It uses a lot of processor time or memory. Close it if you are not using it.',
      action: 'Open Processes',
    },
    powerSaver: {
      title: 'Power saver is slowing this computer',
      body: (name: string) => `Switch to ${name} for normal speed. You can switch back any time.`,
      action: (name: string) => `Switch to ${name}`,
    },
  },
  power: {
    title: 'Power plan',
    description:
      'How Windows balances speed and energy use. Switching is instant and can be undone.',
    active: 'Active',
    use: 'Use this plan',
    switched: (name: string) => `Switched to ${name}.`,
  },
  startup: {
    tableLabel: 'Startup apps',
    columns: {
      name: 'App',
      publisher: 'Publisher',
      command: 'Command',
      where: 'Started by',
      enabled: 'Starts with Windows',
    },
    sources: { registry: 'Registry', folder: 'Startup folder' },
    unknownPublisher: 'Unknown',
    adminOnly: 'For all users: changing it needs administrator rights',
    toggle: (name: string) => `Start ${name} with Windows`,
    turnedOff: (name: string) => `${name} will no longer start with Windows.`,
    turnedOn: (name: string) => `${name} will start with Windows.`,
    summary: (on: number, total: number) => `${on} of ${total} start with Windows`,
    note: 'Turning an app off works like Task Manager: the app stays installed and can still be opened.',
  },
  processes: {
    tableLabel: 'Running apps',
    columns: {
      name: 'Name',
      pid: 'Process ID',
      cpu: 'Processor',
      memory: 'Memory',
      action: '',
    },
    measuring: 'Measuring…',
    // Grouped line: one program running as several processes.
    count: (n: number) => `${n} processes`,
    expand: (name: string) => `Show each ${name} process`,
    collapse: (name: string) => `Hide each ${name} process`,
    end: 'End task',
    // Hidden from sight, read after "End task" by screen readers.
    endTarget: (name: string, count: number) =>
      count > 1 ? `${name} (all ${count} processes)` : name,
    confirmTitle: (name: string) => `End ${name}?`,
    confirmGroupTitle: (name: string, count: number) => `End all ${count} ${name} processes?`,
    confirmBody:
      'The app closes immediately. Anything unsaved in it is lost. This cannot be undone. If this is the browser showing ComputerOptimizer, this page closes too.',
    ended: (name: string) => `${name} was ended.`,
    endedSome: (name: string, ended: number, total: number) =>
      ended === total
        ? `${name} was ended (${total} processes).`
        : `${name}: ${ended} of ${total} processes were ended. The rest had already closed or could not be ended.`,
    note: 'Only apps you started can be ended. Windows parts and security software are never offered.',
  },
} as const;
