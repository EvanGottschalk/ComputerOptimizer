/**
 * Append-only record of everything the app changed: one JSON object per line in
 * activity.jsonl. Lines that can't be read (e.g. a crash mid-write) are skipped, never fatal.
 */
import { randomUUID } from 'node:crypto';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { ACTIVITY, DATA_FILES } from '@config/app_config';

export const ACTIVITY_ACTIONS = [
  'recycle',
  'startup-toggle',
  'power-plan',
  'process-end',
  'settings-reset',
] as const;
export const ACTIVITY_OUTCOMES = ['done', 'partial', 'skipped', 'blocked', 'failed'] as const;

const itemSchema = z.object({
  path: z.string(),
  bytes: z.number().nonnegative(),
  outcome: z.string(),
  reason: z.string().optional(),
});

export const activityEntrySchema = z.object({
  id: z.string(),
  ts: z.string(),
  action: z.enum(ACTIVITY_ACTIONS),
  /** Short human description of what was acted on. */
  target: z.string(),
  outcome: z.enum(ACTIVITY_OUTCOMES),
  bytes: z.number().nonnegative().optional(),
  detail: z.string().optional(),
  /** Per-item results for batch actions (e.g. files moved to the Recycle Bin). */
  items: z.array(itemSchema).optional(),
  /** What's needed to undo it (Phase 4/5), e.g. the previous power plan. */
  undo: z.object({ kind: z.string(), data: z.record(z.string(), z.unknown()) }).optional(),
  /** Set on the entry that undid another one: the id of the entry it undid. */
  undoOf: z.string().optional(),
});

export type ActivityEntry = z.infer<typeof activityEntrySchema>;
export type NewActivity = Omit<ActivityEntry, 'id' | 'ts'>;

export interface ActivityPage {
  entries: ActivityEntry[];
  /** Pass as `before` to get the next (older) page; null when there is none. */
  nextBefore: string | null;
}

export interface ActivityLog {
  append(entry: NewActivity): Promise<ActivityEntry>;
  list(options?: { limit?: number; before?: string }): Promise<ActivityPage>;
  /** One entry by id (null if unknown). */
  get(id: string): Promise<ActivityEntry | null>;
  /** Ids of entries that have been undone. */
  undoneIds(): Promise<Set<string>>;
}

export function createActivityLog(dir: string, now: () => Date = () => new Date()): ActivityLog {
  const file = path.join(dir, DATA_FILES.activity);
  // Appends run one after another so concurrent actions can't interleave lines.
  let queue: Promise<unknown> = Promise.resolve();

  async function readAll(): Promise<ActivityEntry[]> {
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch {
      return [];
    }
    const entries: ActivityEntry[] = [];
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue;
      try {
        const parsed = activityEntrySchema.safeParse(JSON.parse(line));
        if (parsed.success) entries.push(parsed.data);
      } catch {
        // Unreadable line: skip.
      }
    }
    return entries;
  }

  return {
    async get(id) {
      return (await readAll()).find((e) => e.id === id) ?? null;
    },

    async undoneIds() {
      const all = await readAll();
      return new Set(all.flatMap((e) => (e.undoOf ? [e.undoOf] : [])));
    },

    append(entry) {
      const parsed = activityEntrySchema.safeParse({
        ...entry,
        id: randomUUID(),
        ts: now().toISOString(),
      });
      if (!parsed.success) return Promise.reject(parsed.error);
      const full = parsed.data;
      const write = queue.then(async () => {
        await mkdir(dir, { recursive: true });
        await appendFile(file, JSON.stringify(full) + '\n', 'utf8');
        return full;
      });
      queue = write.catch(() => undefined);
      return write;
    },

    async list(options = {}) {
      const limit = Math.min(
        Math.max(1, Math.floor(options.limit ?? ACTIVITY.defaultPageSize)),
        ACTIVITY.maxPageSize,
      );
      const newestFirst = (await readAll()).reverse();
      const start = options.before ? newestFirst.findIndex((e) => e.id === options.before) + 1 : 0;
      if (options.before && start === 0) return { entries: [], nextBefore: null };
      const entries = newestFirst.slice(start, start + limit);
      const hasMore = start + limit < newestFirst.length;
      return { entries, nextBefore: hasMore ? (entries.at(-1)?.id ?? null) : null };
    },
  };
}
