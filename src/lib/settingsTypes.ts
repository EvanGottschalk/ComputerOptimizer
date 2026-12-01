// JSON shapes for the Settings section (shared by server routes and the screens).

export interface AboutView {
  name: string;
  version: string;
  dataDir: string;
  installDir: string;
  /** The built-in protected list (read-only in the UI). */
  protectedList: { locations: string[]; names: string[]; extensions: string[] };
}

export interface ActivityEntryView {
  id: string;
  ts: string;
  action: 'recycle' | 'startup-toggle' | 'power-plan' | 'process-end' | 'settings-reset';
  target: string;
  outcome: 'done' | 'partial' | 'skipped' | 'blocked' | 'failed';
  bytes?: number;
  detail?: string;
  items?: { path: string; bytes: number; outcome: string; reason?: string }[];
  /** Set when this entry undid an earlier one. */
  undoOf?: string;
  /** This entry can still be undone. */
  canUndo: boolean;
  /** This entry was undone later. */
  undone: boolean;
}

export interface ActivityPageView {
  entries: ActivityEntryView[];
  nextBefore: string | null;
}
