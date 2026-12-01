/**
 * The user's settings: settings.json in the data folder, laid over the defaults.
 *
 * Reading is forgiving: a field that is missing or invalid falls back to its default, so one
 * bad value never resets everything. A file that isn't JSON at all is kept aside as
 * settings.json.bad-<time> and defaults are used.
 * Writing is strict (the patch is validated) and atomic (write a temp file, then rename).
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA_FILES, DATA_WRITE } from '@config/app_config';
import {
  defaultSettings,
  settingsPatchSchema,
  settingsSchema,
  type Settings,
  type SettingsPatch,
  type SettingsSection,
} from '@/lib/settingsSchema';

export interface SettingsStore {
  load(): Promise<Settings>;
  /** Validates and applies a partial update; throws a ZodError if it is invalid. */
  update(patch: unknown): Promise<Settings>;
  reset(): Promise<Settings>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Keeps every stored field that is valid on its own; uses the default for the rest. */
export function mergeOverDefaults(stored: unknown): Settings {
  const result = defaultSettings();
  if (!isPlainObject(stored)) return result;
  for (const section of Object.keys(result) as SettingsSection[]) {
    const storedSection = stored[section];
    if (!isPlainObject(storedSection)) continue;
    const shape = settingsSchema.shape[section].shape as Record<
      string,
      { safeParse(v: unknown): { success: boolean; data?: unknown } }
    >;
    const target = result[section] as Record<string, unknown>;
    for (const key of Object.keys(shape)) {
      if (!(key in storedSection)) continue;
      const parsed = shape[key]!.safeParse(storedSection[key]);
      if (parsed.success) target[key] = parsed.data;
    }
  }
  return result;
}

/**
 * On Windows, antivirus or indexing can hold a just-written file for a moment, making the
 * rename fail with EPERM / EBUSY. Retry briefly before giving up.
 */
export async function renameWithRetry(
  from: string,
  to: string,
  attempts: number = DATA_WRITE.renameAttempts,
  doRename: (a: string, b: string) => Promise<void> = rename,
): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await doRename(from, to);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (i >= attempts || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) {
        throw error;
      }
      await new Promise((r) => setTimeout(r, DATA_WRITE.renameDelayMs * i));
    }
  }
}

export function applyPatch(current: Settings, patch: SettingsPatch): Settings {
  return settingsSchema.parse({
    general: { ...current.general, ...patch.general },
    scanning: { ...current.scanning, ...patch.scanning },
    safety: { ...current.safety, ...patch.safety },
  });
}

export function createSettingsStore(
  dir: string,
  now: () => Date = () => new Date(),
): SettingsStore {
  const file = path.join(dir, DATA_FILES.settings);
  // Updates run one after another so two quick changes can't overwrite each other.
  let queue: Promise<unknown> = Promise.resolve();

  async function load(): Promise<Settings> {
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch {
      return defaultSettings();
    }
    try {
      return mergeOverDefaults(JSON.parse(text));
    } catch {
      const stamp = now().toISOString().replace(/[:.]/g, '-');
      await rename(file, `${file}.bad-${stamp}`).catch(() => undefined);
      return defaultSettings();
    }
  }

  async function save(settings: Settings): Promise<Settings> {
    await mkdir(dir, { recursive: true });
    const temp = `${file}.tmp`;
    await writeFile(temp, JSON.stringify(settings, null, 2) + '\n', 'utf8');
    await renameWithRetry(temp, file);
    return settings;
  }

  function enqueue(task: () => Promise<Settings>): Promise<Settings> {
    const run = queue.then(task);
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    load,
    update(patch) {
      const parsed = settingsPatchSchema.safeParse(patch);
      if (!parsed.success) return Promise.reject(parsed.error);
      return enqueue(async () => save(applyPatch(await load(), parsed.data)));
    },
    reset() {
      return enqueue(() => save(defaultSettings()));
    },
  };
}
