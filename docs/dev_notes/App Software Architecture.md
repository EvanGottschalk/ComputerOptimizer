# App Software Architecture

*Last updated: 2026-11-30 · Status: Planned (see `Plans/1 - Initial Development Plan.md`). Nothing is built yet. Update this as code lands.*

## 1. High-Level Shape

```
┌──────────────────────────── User's computer ────────────────────────────┐
│                                                                          │
│  Browser tab (React UI)  ──HTTP/SSE──▶  Next.js server (Node.js)         │
│  http://127.0.0.1:<port>               bound to 127.0.0.1 only           │
│                                         │                                │
│                                         ├─ security middleware           │
│                                         ├─ API route handlers (zod)      │
│                                         ├─ scan engine (worker thread)   │
│                                         ├─ safety core (pathGuard)       │
│                                         ├─ actions (recycle, toggles)    │
│                                         ├─ platform adapter (Windows)    │
│                                         └─ app-data store (settings/log) │
│                                                 │                        │
│                                   File system · Registry (HKCU) ·        │
│                                   PowerShell (fixed scripts) · Recycle Bin│
└──────────────────────────────────────────────────────────────────────────┘
```

- **One Next.js (App Router) + TypeScript project.** React renders the UI. Route Handlers under `src/app/api/` run in Node with full OS access.
- **Local-only.** There is no cloud backend, no accounts, and no telemetry.
- **Launch:** `npm start` builds if needed, starts the server on `APP_HOST:APP_PORT` (from `config/app_config.ts`), and opens the browser.

## 2. Folder Layout (planned)

```
config/                     # ALL literal values (Config Paradigm)
  app_config.ts  site_metadata.ts  ui_config.ts  ui_text.ts
  cleanup_config.ts  speedup_config.ts  settings_defaults.ts  external_links.ts
src/
  app/
    layout.tsx              # shell: sidebar + main area, injects session token
    page.tsx                # redirects to /clean-up
    clean-up/page.tsx       # tabs: overview | explore | large-files
    speed-up/page.tsx       # tabs: overview | startup | processes
    settings/page.tsx       # tabs: general | scanning | safety | activity | about
    api/                    # Route Handlers (see §4)
  components/
    shell/                  # Sidebar, TopBar, DiskMiniMeter
    ui/                     # Panel, StatCard, DataTable, SafetyBadge, SizeBar,
                            # ConfirmDialog, ReviewDrawer, Toast, ProgressRing, Treemap
    cleanup/  speedup/  settings/
  hooks/                    # useApi, useScanStream (SSE), useSettings, usePolling
  lib/                      # client helpers: formatBytes, formatAge, apiClient
  server/
    security/               # host/origin/token checks
    safety/pathGuard.ts     # THE gate for every mutating path
    scan/                   # walker (worker), sizeTree, largestFiles, categories/
    actions/                # recycle.ts, startupToggle.ts, power.ts, processEnd.ts
    platform/               # PlatformAdapter interface, windows.ts, scripts/*.ps1
    settings/store.ts
    log/activityLog.ts
middleware.ts               # applies security checks to /api/*
tests/
  unit/  integration/  e2e/  fixtures/makeMessyTree.ts
```

## 3. Key Modules

### 3.1 Security (`src/server/security`, `middleware.ts`)
- The server binds to `127.0.0.1` only.
- **Host check:** the `Host` header must be `127.0.0.1:<port>` or `localhost:<port>`. This blocks DNS rebinding.
- **Origin check:** for any request carrying `Origin`, the Origin must match the same allowlist. This blocks other websites from calling the API.
- **Session token:** a random 32-byte token is generated on each launch, rendered into the page by the root layout, and required as the `X-CO-Token` header on all non-GET API calls.

### 3.2 Safety Core (`src/server/safety/pathGuard.ts`)
- `assertMutable(path, context) → { ok } | { ok:false, reason }`.
- It normalizes the path, resolves symlinks and junctions, and lowercases it on Windows.
- Rules come from `config/cleanup_config.ts`:
  - The built-in protected roots are hard-blocked.
  - The path must be inside the active scan roots or an allowlisted cache location.
  - User-protected folders (from Settings) are also blocked.
  - Drive roots and the user-profile root are blocked.
- Every action module calls it. There is no other route to `trash()`.

### 3.3 Scan Engine (`src/server/scan`)
- Runs in a **worker thread** so the API stays responsive.
- Iterative `fs.opendir` walk with bounded concurrency. It uses `lstat` and never follows links/junctions, and it skips excluded/protected paths. `EACCES`/`EPERM` errors are counted, not thrown.
- Outputs:
  - a compact **size tree** (folder → aggregated bytes/count)
  - a **top-N largest files** heap
  - per-extension totals
- Scans are kept in memory by `scanId`, and only the latest scan per root set is kept.
- Progress is posted to the main thread, throttled, and exposed as **SSE** (`text/event-stream`).
- **Category detectors** (`scan/categories/*.ts`) each implement `detect(ctx) → CleanupItem[]`. A `CleanupItem` is `{ id, path, bytes, category, safety: 'safe'|'review'|'protected', reason, lastAccessed? }`.

### 3.4 Actions (`src/server/actions`)
- `recycle.ts`: takes item IDs (never raw paths from the client). It resolves them to server-known paths, runs `pathGuard` on each, then calls `trash`. It returns per-item outcomes and writes to the activity log.
- `startupToggle.ts`: flips the HKCU `...\Explorer\StartupApproved\Run` (or `StartupFolder`) binary value: `02…` means enabled and `03…` means disabled. It saves the prior value for undo.
- `power.ts`: reads and sets the active power scheme via `powercfg` (only to known GUIDs from config). It stores the previous scheme for undo.
- `processEnd.ts`: ends a process only if it is owned by the current user and not in the critical-process denylist.

### 3.5 Platform Adapter (`src/server/platform`)
```ts
interface PlatformAdapter {
  listDrives(): Promise<Drive[]>;
  knownFolders(): Promise<KnownFolders>;          // Temp, Downloads, Desktop, AppData…
  recycleBinInfo(): Promise<{ bytes: number; items: number }>;
  emptyRecycleBin(): Promise<void>;               // only behind typed confirmation
  listStartupItems(): Promise<StartupItem[]>;
  setStartupItemEnabled(id: string, enabled: boolean): Promise<UndoToken>;
  getPowerScheme(): Promise<PowerScheme>;  setPowerScheme(guid: string): Promise<UndoToken>;
}
```
- `windows.ts` runs **fixed** `.ps1` scripts in `platform/scripts/` with `powershell -NoProfile -NonInteractive -File`. Arguments are passed as separate argv entries. Output is JSON (`ConvertTo-Json`) and is validated with zod.

### 3.6 Persistence (`%APPDATA%\ComputerOptimizer\`)
- `settings.json`: the user's settings, deep-merged over `config/settings_defaults.ts` and validated with zod.
- `activity.jsonl`: an append-only action log `{ ts, action, target, bytes, outcome, undo? }`.
- There is no database in V1.

## 4. API Surface (planned)

All inputs are validated with zod. All non-GET calls require the session token.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/drives` | Drives with total/free |
| POST | `/api/scan` | Start a scan `{ roots[] }` → `{ scanId }` |
| GET | `/api/scan/:id/events` | SSE progress / done / error |
| DELETE | `/api/scan/:id` | Cancel a scan |
| GET | `/api/scan/:id/tree?path=` | Children of a folder with sizes |
| GET | `/api/scan/:id/files` | Largest files with filters (size, ext group, age, path) |
| GET | `/api/cleanup/suggestions` | Category items for the latest scan |
| POST | `/api/cleanup/execute` | `{ itemIds[] }` → move to Recycle Bin, per-item results |
| GET / POST | `/api/recycle-bin` | Info / empty (typed confirmation token) |
| GET | `/api/system/snapshot` | CPU, RAM, disk, uptime, top processes |
| GET | `/api/startup` | Startup items |
| POST | `/api/startup/:id/toggle` | Enable/disable (reversible) |
| GET | `/api/processes` | Live process list |
| POST | `/api/processes/:pid/end` | End a non-critical user process |
| GET / POST | `/api/power` | Read / set the power scheme |
| GET | `/api/speedup/recommendations` | Quick Wins rules output |
| GET / PUT | `/api/settings` | Read / update settings |
| GET | `/api/activity` | Activity log (paged) |
| POST | `/api/activity/:id/undo` | Undo a reversible action |

## 5. Client Data Flow
- Pages are client components that fetch through `lib/apiClient.ts`. The client adds the token and parses errors into toasts.
- `useScanStream(scanId)` subscribes to SSE and holds progress state.
- Live panels (snapshot, processes) use `usePolling(interval)` with the intervals from `config/app_config.ts`, and pause when the tab is hidden.
- Scan results and settings are kept in a small React context so the sidebar disk meter and the Speed Up recommendations can reuse them.

## 6. Testing
- **Vitest:** pathGuard (exhaustive), detectors against fixtures, sizeTree, recommendation rules, settings merge, security checks.
- **Integration:** route handlers against `tests/fixtures/makeMessyTree.ts` output in a temp folder.
- **Playwright e2e:** navigation, scan → review → clean on fixtures, startup toggle with a mocked adapter.
- Every test that touches the real system is read-only.

## 7. Key Dependencies
`next`, `react`, `typescript`, `tailwindcss`, `systeminformation`, `trash`, `zod`, `@tanstack/react-table`, `@tanstack/react-virtual`, `open`, `vitest`, `@playwright/test`.
