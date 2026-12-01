// Sample data shown ONLY on the hidden design-preview route (PREVIEW_ROUTE in ui_config.ts).
// It exists so the look can be reviewed before real data is wired up. Never used elsewhere.
import type { Safety } from './safety';

const GB = 1024 ** 3;
const MB = 1024 ** 2;

export const PREVIEW_STATS = [
  { label: 'Can be freed safely', bytes: 14.2 * GB, hint: 'Temp files, browser and app caches' },
  { label: 'Worth reviewing', bytes: 38.6 * GB, hint: 'Old downloads, installers, large videos' },
  { label: 'Recycle Bin', bytes: 2.3 * GB, hint: 'Empty it from Windows when you are sure' },
] as const;

export const PREVIEW_GAUGE = { drive: 'C:', usedBytes: 402 * GB, totalBytes: 476 * GB };

export const PREVIEW_SIZE_BARS = [
  { label: 'Videos', bytes: 61.4 * GB },
  { label: 'AppData', bytes: 38.2 * GB },
  { label: 'Downloads', bytes: 22.9 * GB },
  { label: 'Documents', bytes: 9.7 * GB },
] as const;

export const PREVIEW_PROGRESS = [0.18, 0.64, 1] as const;

export interface PreviewRow {
  id: string;
  name: string;
  location: string;
  bytes: number;
  ageDays: number;
  safety: Safety;
}

const NAMES: Array<[string, string, number, number, Safety]> = [
  ['screen-recording-2024-03.mp4', 'C:\\Users\\You\\Videos', 8.4 * GB, 612, 'review'],
  ['ubuntu-24.04-desktop-amd64.iso', 'C:\\Users\\You\\Downloads', 5.9 * GB, 401, 'review'],
  [
    'Cache_Data',
    'C:\\Users\\You\\AppData\\Local\\Google\\Chrome\\User Data\\Default\\Cache',
    1.8 * GB,
    2,
    'safe',
  ],
  ['_cacache', 'C:\\Users\\You\\AppData\\Local\\npm-cache', 1.2 * GB, 40, 'safe'],
  ['photos-backup-2022.zip', 'C:\\Users\\You\\Downloads', 960 * MB, 730, 'review'],
  ['pagefile.sys', 'C:\\', 6.0 * GB, 0, 'protected'],
  ['ExampleSetup-1.2.exe', 'C:\\Users\\You\\Downloads', 214 * MB, 198, 'review'],
  ['CrashDumps', 'C:\\Users\\You\\AppData\\Local', 512 * MB, 92, 'safe'],
  ['Temp', 'C:\\Users\\You\\AppData\\Local', 3.1 * GB, 1, 'safe'],
  ['hiberfil.sys', 'C:\\', 12.7 * GB, 0, 'protected'],
];

// The rows above repeated with variations (~170 rows) so virtualization can be seen working.
// Protected system files appear once: Windows never has numbered copies of them.
export const PREVIEW_ROWS: PreviewRow[] = Array.from({ length: 200 }, (_, i) => {
  const [name, location, bytes, ageDays, safety] = NAMES[i % NAMES.length]!;
  const copy = Math.floor(i / NAMES.length);
  if (copy > 0 && safety === 'protected') return null;
  return {
    id: `row-${i}`,
    name: copy === 0 ? name : name.replace(/(\.[^.]+)?$/, ` (${copy})$1`),
    location,
    bytes: Math.round(bytes / (copy + 1)),
    ageDays: ageDays + copy * 7,
    safety,
  };
}).filter((row): row is PreviewRow => row !== null);

// Column widths for the preview table: name, location, size, modified, safety.
export const PREVIEW_TABLE_GRID =
  'minmax(12rem,2fr) minmax(14rem,3fr) minmax(6rem,0.8fr) minmax(8rem,1fr) minmax(7.5rem,0.9fr)';

export const PREVIEW_DRAWER_ITEMS = PREVIEW_ROWS.filter((r) => r.safety === 'safe').slice(0, 6);
