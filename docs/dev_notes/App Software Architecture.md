# App Software Architecture

*Last updated: 2026-11-30 · Status: **Phases 0 (scaffolding) and 1 (app shell and design system) built**. Later phases are still planned (see `Plans/1 - Initial Development Plan.md`). Update this as code lands.*

> **Next.js 16 notes that affect later phases**
> - `middleware.ts` has been renamed to **`proxy.ts`**, so the Phase 2 security checks go in `proxy.ts`.
> - Page `searchParams` and `params` are **Promises**.
> - The bundled docs are in `node_modules/next/dist/docs/` (see `AGENTS.md`).
>
> **TanStack Table is v9:** use `useTable` with an explicit `tableFeatures({...})` registry. The package ships agent guidance in `node_modules/@tanstack/react-table/skills/`.

## 0. What Exists Today

### Phase 1: App shell and design system
See `Features/1 - App Shell and Design System.md` for the full description.

| Area | Files | Notes |
|---|---|---|
| Design tokens | `config/ui_config.ts`, `src/lib/themeVars.ts`, `src/lib/themeScript.ts`, `src/app/globals.css` | `themeCss()` emits `:root` tokens plus one colour block per `[data-theme]`. It's injected in `<head>` with a pre-paint theme script. Tailwind tokens are mapped in `globals.css`. |
| Copy | `config/ui_text.ts`, `config/safety.ts` | Nav, section and tab copy, empty states, component strings, safety labels. |
| Shell | `src/components/shell/*` | AppShell, Sidebar (responsive and collapsible), DriveGauge, WaferMark, SectionHeader (URL tabs), SectionView, PageContainer. |
| Components | `src/components/ui/*` | Button, Panel, StatCard, SafetyBadge, SizeBar, ProgressRing, EmptyState, ConfirmDialog, Drawer, Toast, DataTable (TanStack Table v9 + Virtual), icons (lucide-react). |
| Routes | `src/app/{clean-up,speed-up,settings,preview}/page.tsx`, `src/app/page.tsx` | `/` redirects to `/clean-up`. `/preview` is the hidden design-review page. |
| Helpers | `src/lib/format.ts`, `src/lib/sections.ts`, `src/lib/cn.ts` | `formatBytes` (1024-based, Windows-style labels), `formatAge`, `toPercent`; tab resolution; class joining. |
| New deps | `@fontsource-variable/archivo`, `lucide-react`, `@tanstack/react-table` (v9), `@tanstack/react-virtual` | All local, so the app needs no network. |

### Phase 0: Scaffolding

| Area | Files | Notes |
|---|---|---|
| Toolchain | `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc.json` | Next.js 16 (App Router), React 19, TypeScript (strict, `noUncheckedIndexedAccess`), Tailwind CSS 4, ESLint (next core-web-vitals + TS), Prettier. ESM (`"type": "module"`). Node ≥ 22.12. |
| Path aliases | `tsconfig.json`, `vitest.config.ts` | `@/*` → `src/*`, `@config/*` → `config/*`. `config/EXAMPLE - *.ts` are style references only, excluded from type-checking and linting. |
| Config | `config/app_config.ts`, `site_metadata.ts`, `ui_config.ts`, `ui_text.ts`, `external_links.ts` | Host/port, launcher behaviour, page metadata, theme tokens (dark default + light), fonts, all UI/launcher strings. |
| Theming | `src/lib/themeVars.ts`, `src/app/layout.tsx`, `src/app/globals.css` | Theme tokens from `ui_config.ts` → `--co-*` CSS variables set on `<html>` (plus `data-theme`) → mapped to Tailwind tokens (`bg-surface`, `text-muted`, `from-accent`…) in `globals.css`. Colour values never live in CSS or components. System font stacks only, so it works offline. |
| UI | `src/app/page.tsx` | Placeholder landing panel. Replaced by the app shell in Phase 1. |
| Launcher | `scripts/launch.ts` (run with `tsx`) | `npm start`: checks the port is free, using both a connect probe and a bind probe. The connect probe is needed because on Windows another program on `0.0.0.0:<port>` doesn't block binding `127.0.0.1:<port>`. It rebuilds when anything in `LAUNCHER.buildInputs` is newer than `.next/BUILD_ID` (or with `--rebuild`), runs `next start -H 127.0.0.1 -p 4710`, waits until it responds, then opens the browser (unless `--no-open`). `npm run dev`: the same, but runs `next dev` and skips the build. Ctrl+C stops the server. |
| Tests | `vitest.config.ts`, `playwright.config.ts`, `tests/` | `npm test` runs the Vitest unit/integration tests. `npm run test:e2e` runs the Playwright tests (the dev server starts and stops automatically). |
| Fixture | `tests/fixtures/makeMessyTree.ts` | Builds a fake Windows layout (Windows, Program Files, ProgramData, Users/TestUser/AppData/…, Downloads, Videos…) in a `co-fixture-*` temp folder. It includes old/recent temp files, browser caches, browser credential files, app caches, installers, archives, large files, and a junction into the fake `Windows` folder. Every file is tagged with its expected safety rating (`safe`/`review`/`protected`/`ignored`) for the Phase 3 detector tests. `cleanup()` refuses to delete anything except its own temp folder and removes the junction before deleting recursively. |

### npm scripts
| Script | Does |
|---|---|
| `npm start` | Production launch (build if stale → serve → open browser) |
| `npm run dev` | Dev launch with hot reload |
| `npm run build` | `next build` |
| `npm run lint` / `typecheck` / `format` / `format:check` | Code quality |
| `npm test` / `test:watch` | Vitest |
| `npm run test:e2e` | Playwright (one-time setup: `npx playwright install chromium`) |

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
proxy.ts                    # applies security checks to /api/* (Next 16 renamed middleware → proxy)
tests/
  unit/  integration/  e2e/  fixtures/makeMessyTree.ts
```

## 3. Key Modules

### 3.1 Security (`src/server/security`, `proxy.ts`)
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
| GET | `/api/recycle-bin` | Recycle Bin size + item count (info only; no emptying in V1) |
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
