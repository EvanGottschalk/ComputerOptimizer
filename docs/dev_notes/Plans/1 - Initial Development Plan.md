# 1 - Initial Development Plan

*Created: 2026-11-30 · Status: **Complete: all phases built (2026-12-01).** Each phase below has a "Built as planned, with these changes" note; the original plan text is kept under it for reference.*

This plan takes ComputerOptimizer from an empty repo to a working V1 with three sections: **Clean Up**, **Speed Up**, and **Settings**. It is based on `App Initial Description.md` and the rules in `CLAUDE.md`.

Related docs (filled alongside this plan):
- `App Software Architecture.md`: stack, folder layout, server/API design, security model
- `App UI Architecture.md`: screens, navigation, and how sections connect
- `App Full Description.md`: what each feature does for the user
- `App Future Features To-do List.md`: ideas kept out of V1 on purpose

---

## 1. The Core Constraint: A Browser Can't Touch the Computer

A web page in a browser is sandboxed. It cannot list folders, measure disk usage, read startup programs, or delete files. So ComputerOptimizer has to be **two pieces running on the user's own machine**:

1. **A local server (Node.js).** It does all the real work: scanning, reading system info, moving files to the Recycle Bin, toggling startup items.
2. **A browser UI.** It talks to that local server over `http://127.0.0.1:<port>`.

**Decision:** Use **one Next.js (App Router) + TypeScript project** for both. Next.js Route Handlers run in Node on the user's machine, so they get full `fs` / `child_process` access, while React handles the UI. The user runs one command (`npm start`). That starts the server and opens their browser. This also matches the conventions already in `config/EXAMPLE - *.ts` (Next.js metadata, Tailwind-style tokens).

**Target OS for V1: Windows 10/11** (the lead's machine). All OS-specific code sits behind a `platform/` adapter interface, so macOS/Linux can be added later without touching the UI or the API routes.

---

## 2. Safety Principles (Non-Negotiable for Every Feature)

"Safely, without messing up the computer" is the product's main promise. Every phase below follows these rules:

1. **Scanning is read-only.** Looking never changes anything.
2. **No permanent deletes.** Files are moved to the **Recycle Bin**, never unlinked. V1 has no irreversible actions at all: the Recycle Bin is shown for information only, and the user empties it themselves in Windows.
3. **Protected-path guard.** One server-side module (`pathGuard`) must approve every path before any write or delete. It hard-blocks system locations (`C:\Windows`, `Program Files*`, `ProgramData` except known cache folders, the user-profile root, drive roots, anything outside the scanned roots, and symlink/junction targets). The guard is unit-tested heavily, and the UI cannot bypass it.
4. **Safety rating on every suggestion.** Each cleanup item is tagged **Safe** (regenerable caches/temp), **Review** (user files such as old Downloads or large videos), or **Protected** (shown for information only, with no delete button).
5. **Preview before action.** Every change goes through a Review step that lists exactly what will happen and how much space it frees.
6. **Reversible system changes only.** Speed Up only makes changes that can be undone with one click (e.g., disabling a startup item uses the same `StartupApproved` registry flag Windows Task Manager uses). There are no "registry cleaners", no service tweaks, and no driver changes.
7. **No admin rights by default.** The app runs as the normal user. Anything that would need elevation is shown as information only in V1.
8. **Activity log.** Every action (what, when, bytes freed, undo info) is appended to a local log the user can see in Settings.
9. **Localhost lockdown.** The server binds to `127.0.0.1` only, checks the `Host` and `Origin` headers (this blocks DNS-rebinding and attacks from other sites), and requires a per-launch session token on every mutating API call.

---

## 3. Phases

Each phase ends with something the lead can run and review.

### Phase 0: Project Scaffolding ✅ Done (2026-11-30)
> **Built as planned, with these changes:**
> - The app runs on port **4710**, not 3000, so it doesn't collide with other local Next.js dev servers.
> - TypeScript is pinned to **6.0.x**, because typescript-eslint (used by Next's ESLint config) doesn't support TS 7 yet.
> - Fonts are system font stacks, so the app works fully offline.
>
> See `App Software Architecture.md` §0 for what exists.

- Initialize Next.js (App Router, TypeScript strict, Tailwind CSS, ESLint, Prettier) in the repo root.
- Path aliases: `@config/*` → `config/*`, `@/*` → `src/*`.
- Fill the empty `config/` files and add new ones (see §4). The `EXAMPLE - *.ts` files stay as style references.
- `npm start` script: build if needed, start Next on `127.0.0.1:<APP_PORT>`, then open the default browser.
- Test tooling: **Vitest** (unit) + **Playwright** (e2e).
- A test-fixture generator that builds a fake "messy computer" folder tree in a temp directory, so cleanup code is never developed against real files.

### Phase 1: App Shell and Design System ✅ Done (2026-11-30). Checkpoint A approved.
> **Built as planned, with these changes:**
> - The look has a concrete concept, **"Cleanroom"**:
>   - slate background with a UV-periwinkle accent
>   - a thin-film "silicon wafer" gradient reserved for the drive gauge and scan progress
>   - a wafer logo mark
>   - Archivo Variable (bundled locally), with expanded-width titles
> - The sidebar's "disk mini meter" became a vertical **drive gauge**. It shows its empty state until the drives API exists.
> - Added a hidden **`/preview`** page that shows every component with sample data in both themes, for review.
> - `DataTable` uses TanStack Table **v9** (the current major version), whose API differs from v8.
>
> See `Features/1 - App Shell and Design System.md`.

- Light-weight, clean, futuristic look. **Dark theme by default**, with a Light option. Deep neutral background, glassy panels, one accent gradient, thin lines, generous spacing, subtle motion. All tokens (colors, radii, fonts, durations) live in `config/ui_config.ts`.
- Left **sidebar** with Clean Up / Speed Up / Settings, an active indicator, collapse-to-icons, and a disk-space mini meter at the bottom.
- Responsive layout: on narrow windows the sidebar becomes an icon rail, and on very narrow ones a top bar.
- Shared components: `Panel`, `StatCard`, `DataTable` (sort/filter/virtualized), `SafetyBadge`, `SizeBar`, `ConfirmDialog`, `ReviewDrawer`, `Toast`, `EmptyState`, `ProgressRing`.
- All UI strings come from `config/ui_text.ts`.

### Phase 2: Local Server Foundation (the Safety Core) ✅ Done (2026-11-30). Checkpoint B approved.
> **Built as planned, with these changes:**
> - The proxy lives at **`src/proxy.ts`**: with a `src/` folder, Next expects it there, not at the repo root. It also checks `Sec-Fetch-Site`. A link from another site may *open* a page, but other sites may never call the API.
> - The launcher generates the session token and passes it to the server in an environment variable. The page receives it in a `<meta>` tag rendered per request.
> - The platform adapter does the **reads** now: drives, known folders, Recycle Bin info, startup items, power plans. The two **changes** (toggling a startup item, switching the power plan) come with Phase 4, which uses them.
> - `ProgramData` is fully protected, with no cache exceptions. Anything there needs admin rights, which V1 doesn't use.
> - Five read-only API routes exist already (`/api/health`, `/api/drives`, `/api/recycle-bin`, `/api/settings`, `/api/activity`). The sidebar **drive gauge now shows real data**.
> - Moving to the Recycle Bin calls `trash` with `glob: false`, so a file named like a pattern (`[draft]*.txt`) can never match other files.
>
> See `Features/2 - Safety Core and Local Server.md`.

- `src/server/security/`: Host/Origin checks + session-token check, wired in through Next.js **`proxy.ts`** (Next 16 renamed `middleware.ts` to `proxy.ts`).
- `src/server/safety/pathGuard.ts`: protected-path rules, normalization, symlink/junction resolution. **100% unit-test coverage required.**
- `src/server/actions/recycle.ts`: move-to-Recycle-Bin via the `trash` package, with per-item results (moved / skipped-in-use / blocked-by-guard).
- `src/server/log/activityLog.ts`: append-only JSONL in the app-data folder (`%APPDATA%\ComputerOptimizer\`).
- `src/server/platform/`: an `PlatformAdapter` interface + `windows.ts` implementation (drives, known folders, startup items, power plans, recycle bin info). It shells out to PowerShell with **fixed, parameterized scripts only**, never with string-built commands from user input.
- `src/server/settings/store.ts`: settings JSON in the app-data folder, merged over defaults from `config/settings_defaults.ts`.

### Phase 3: Clean Up ✅ Done (2026-11-30). Checkpoint C approved.
> **Built as planned, with these changes:**
> - The scan runs on the main thread with **async, bounded-parallel I/O** instead of a worker thread. Bundling a worker under Turbopack is fragile, and the server stays responsive during a scan (measured: about 5 ms per API call mid-scan). The launcher raises Node's file thread pool to 16, which made scanning about 2.3× faster.
> - The scan and cleanup endpoints live under `/api/scan/:id/…`, including `suggestions` and `clean`, because item ids belong to one scan. Large files are filtered in the browser (the list is capped at 5,000).
> - Cache "containers" offer their **contents** as items, so the cache folder itself always remains.
> - System folders are not entered when a whole drive is scanned.
> - **Dev mode isn't suitable for big scans** (React's development instrumentation made memory grow past 5 GB). `npm start` used about 300 MB for 5 million files.
> - Checkpoint C's "full Clean Up run on the fixture tree" is covered by unit tests with a fake Recycle Bin. The e2e tests stop at the confirm dialog, so your real Recycle Bin isn't filled by test runs.
>
> See `Features/3 - Clean Up.md`.

**Server**
- **Scan engine** (`src/server/scan/`): walks the chosen roots with `fs.opendir` in a worker thread, with bounded concurrency. It skips the protected paths and the user's exclusions, never follows junctions, and is tolerant of permission errors. It builds an in-memory size tree plus a "largest files" heap. It streams progress (files seen, bytes, current folder) to the UI via **Server-Sent Events** and can be cancelled.
- **Category detectors** (`src/server/scan/categories/`): each one returns items with a size and a safety rating:
  - Temp files (`%TEMP%`, `C:\Windows\Temp` read-only/info): **Safe**, older than N hours only
  - Browser caches (Chrome, Edge, Firefox, Brave cache dirs; never profiles, cookies, or passwords): **Safe**
  - App caches on a curated allowlist (e.g., npm/yarn/pnpm caches, crash dumps, thumbnail cache): **Safe**
  - Recycle Bin contents (size + item count): **info only**, with a hint to empty it in Windows
  - Old Downloads (not opened in X days, configurable): **Review**
  - Large files (≥ configurable threshold): **Review**
  - Installers/archives in Downloads/Desktop (`.exe`, `.msi`, `.zip`, `.iso`): **Review**
- Endpoints: `GET /api/drives`, `POST /api/scan` (start), `GET /api/scan/:id/events` (SSE), `GET /api/scan/:id/tree?path=`, `GET /api/scan/:id/files?filters…`, `GET /api/cleanup/suggestions`, `POST /api/cleanup/execute`.

**UI** (detail in `App UI Architecture.md`)
- **Overview** tab: a drive usage card per drive, a "reclaimable space" headline, and category cards with size and safety badge.
- **Explore** tab: a folder breakdown (treemap + drill-down breadcrumb list).
- **Large Files** tab: a filterable, sortable, virtualized table (size, type, age, location, safety), with multi-select.
- **Review & Clean** drawer: the exact list of items, total space to free, and a "Move to Recycle Bin" button. Afterwards it shows a results summary (freed / skipped / blocked) and a link to the Activity log.

### Phase 4: Speed Up ✅ Done (2026-12-01). Checkpoint D approved.
> **Built as planned, with these changes:**
> - **No `systeminformation` package.** Readings come from Node (`os`, `fs.statfs`) and processes from one fixed `Get-Process` script. That's one dependency fewer, and fast enough to poll.
> - **"End task" eligibility** is: your own Windows session, not on the critical list, and not the app itself. The pid is re-checked just before ending. (Owner lookups need admin rights or are slow.)
> - Startup "impact" isn't shown (Windows measures it with admin-only tracing). The publisher is shown instead.
> - The **Undo** endpoint (`POST /api/activity/:id/undo`) arrived now rather than in Phase 5, because Speed up's notifications need it. Each change can be undone once.
> - The "Clean safe items" Quick win opens Clean up with the review panel already open (`/clean-up?review=safe`).
> - **Checkpoint D** (toggle + undo on the real machine) is for you to try. Automated tests never change your real startup apps or power plan. Only an opt-in test writes a flag for a made-up name, then removes it.
>
> See `Features/4 - Speed Up.md`.

All changes here are reversible or read-only.
- **System snapshot:** CPU, memory, disk free, uptime, and top resource users. Uses the `systeminformation` package and refreshes every few seconds while visible.
- **Startup Apps manager:** lists items from HKCU/HKLM `Run` keys and the Startup folders, with publisher, an estimated impact, and an enabled state. Users can toggle enabled/disabled through the `StartupApproved` flag (HKCU items in V1; HKLM items need admin, so those are shown as info only). Toggles are logged and can be undone.
- **Heavy Processes:** a live list of the top CPU/RAM user processes. "End task" appears only for processes owned by the current user that are not on a critical-process denylist (e.g., `explorer.exe`, `csrss`, `svchost`, security software). Ending a task needs a confirmation.
- **Quick Wins checklist:** rule-based recommendations, each linking to the right action:
  - Uptime > N days → suggest a restart (info only)
  - System drive < X% free → link to Clean Up
  - Many high-impact startup items → link to Startup Apps
  - Power plan is "Power saver" on a plugged-in desktop → offer to switch to Balanced (reversible)
  - Temp/cache bloat > threshold → one-click "Clean safe items" (goes through the same Review drawer)
- Endpoints: `GET /api/system/snapshot`, `GET /api/startup`, `POST /api/startup/:id/toggle`, `GET /api/processes`, `POST /api/processes/:pid/end`, `GET /api/power`, `POST /api/power`, `GET /api/speedup/recommendations`.

### Phase 5: Settings ✅ Done (2026-12-01).
> **Built as planned, with these changes:**
> - **The theme lives in the saved settings and is rendered by the server** (no localStorage). "System" is labelled "Match Windows" and follows it live. The design preview's switch now previews only.
> - **"Include hidden files" was dropped:** Node can't see the hidden attribute, and AppData (where the caches are) is itself hidden.
> - **"Confirmation strictness"** is *Standard* (one click) or *Strict* (type "move" for your own files).
> - Changing scan settings marks the scan out of date (Clean up shows **Scan again**). Protected folders apply even to a scan already on screen.
> - Settings save as you change them; there's no Save button.
>
> See `Features/5 - Settings.md`.

- **General:** theme (Dark / Light / System; Dark is the default), size units (GB vs GiB), and whether the app opens the browser automatically.
- **Scanning:** default scan roots, an excluded-folders list, the large-file threshold, the "old download" age, and whether to include hidden files.
- **Safety:** confirmation strictness, and viewing the built-in protected list (read-only) and user-added protected folders.
- **Activity History:** the log table with an undo where possible (re-enable a startup item, restore the power plan; files point to the Recycle Bin).
- **About:** version, data folder location, and a "Reset settings" button.

### Phase 6: Hardening and Testing ✅ Done (2026-12-01)
> **What was done:**
> - **Security headers** on every response: the app can't be shown inside another site's frame (clickjacking), plus `nosniff`, `no-referrer` and a minimal Permissions-Policy. Verified on the production build.
> - **Friendly error and not-found screens** (`src/app/error.tsx`, `not-found.tsx`).
> - **Accessibility:** automated WCAG 2.1 AA checks (axe) on every screen in both themes, and on Clean up's data-filled screens and review drawer. They found and fixed:
>   - low-contrast faint/muted text (both themes) and light-theme status colours
>   - buttons whose spoken name didn't contain their visible words (the drive gauge, End task, Explore folders)
>   - the gauge losing its name in icon-rail mode
> - **Speed up change flows** in the browser (toggle + Undo, refused change, power plan, End task) with **simulated server answers**, so nothing real changes.
> - **The full Clean Up flow with the real Recycle Bin** (scan → Large files → review → confirm → moved; protected file untouched; recorded in Activity). It's opt-in (`CO_TEST_REAL_RECYCLE=1`); run once, and it passed.
> - **API error handling** unit-tested: clean JSON errors, no internal details leaked.
> - **Performance:** measured on the real machine in Phase 3 (7.8 million files in about 25 min, about 300 MB, API answering in about 5 ms mid-scan).
> - **Manual scan-only pass:** done in Phase 3 on the real profile. It led to the AppData, hard-link and temp-in-use fixes.
>
> Totals: 218 unit/integration tests, and 56 browser tests (+1 opt-in). Coverage: 89% overall, 100% for the safety core.


- Unit: pathGuard, category detectors (against fixtures), the size-tree builder, recommendation rules, settings merge.
- Integration: API routes against the fixture tree (scan → suggest → execute → verify the files landed in the Recycle Bin and protected files were untouched).
- Security: requests with a bad Host / Origin / token are rejected.
- E2E (Playwright): navigation, scan flow, review-and-clean flow on fixtures, startup toggle with a mocked adapter.
- Performance: scanning a ~1M-file tree should stay responsive (worker thread, virtualized tables, throttled SSE).
- Manual QA pass on the real machine with **scan only**, before any real clean.

### Phase 7: Documentation ✅ Done (2026-12-01). Checkpoint E: V1 complete, awaiting your sign-off.
> - All five feature docs exist (`Features/1–5`). The full description, software architecture and UI architecture were audited against the code, and stale "planned" content was rewritten (folder layout, adapter interface, diagram, API table, statuses).
> - Added a root **`README.md`**: what the app does, how to run it, what it never touches, where data lives, and developer commands.


- Create a `docs/dev_notes/Features/` doc as each feature is built, numbered in build order:
  - Written: `1 - App Shell and Design System.md`, `2 - Safety Core and Local Server.md`, `3 - Clean Up.md`, `4 - Speed Up.md`, and `5 - Settings.md`.
- Keep the Software / UI architecture docs and the Full Description in sync.

---

## 4. Planned Config Files (Config Paradigm)

| File | Holds |
|---|---|
| `config/app_config.ts` | App name, host (`127.0.0.1`), port, app-data folder name, SSE throttle, refresh intervals |
| `config/site_metadata.ts` | Page title, description, theme color, color scheme |
| `config/ui_config.ts` | Design tokens (colors, gradients, radii, spacing, fonts, motion), sidebar items, layout breakpoints |
| `config/ui_text.ts` | Every user-facing string |
| `config/cleanup_config.ts` | Category definitions, known cache paths, protected paths, file-type groups, safety rules |
| `config/speedup_config.ts` | Critical-process denylist, recommendation thresholds, power plan GUIDs (Phase 4) |
| `config/settings_defaults.ts` | Default user settings |
| `config/external_links.ts` | Any outbound links (help, repo) |

No `.env` values are needed for V1, because everything is local and non-secret. `.env.example` documents one optional override, `CO_DATA_DIR` (where settings and the activity log live). Tests use it so they never touch `%APPDATA%`.

---

## 5. Key Dependencies

| Package | Why |
|---|---|
| `next`, `react`, `typescript`, `tailwindcss` | App + UI |
| `systeminformation` | CPU/RAM/disk/process stats without custom native code |
| `trash` | Moves files to the Recycle Bin (cross-platform) |
| `@tanstack/react-table` + `@tanstack/react-virtual` | Large, fast, filterable tables |
| `zod` | Validating every API input on the server |
| `open` | Launching the browser on `npm start` |
| `vitest`, `@playwright/test` | Tests |

The treemap will be a small custom SVG/canvas component (squarified layout) to keep the bundle light. A charting library can be added only if it's needed.

---

## 6. Decisions (Answered by the Lead, 2026-11-30)

1. **OS scope:** Windows 10/11 only for V1. The adapter design keeps macOS/Linux open for later.
2. **Empty Recycle Bin:** Info only. The app shows the Recycle Bin's size and item count, and the user empties it themselves in Windows. V1 has no irreversible actions.
3. **Admin features:** Info only in V1. The app runs as a normal user. Admin-only items (HKLM startup items, `C:\Windows\Temp`, Windows Update cache) show a lock icon and can't be changed.
4. **Distribution:** The user runs `npm start` from the repo. Packaging as a single executable is a future feature.
5. **Default theme:** Dark by default, with a Light option.

---

## 7. Suggested Build Order and Checkpoints

1. Phase 0 + 1 → **Checkpoint A:** the shell runs, navigation works, the look is approved. ✅
2. Phase 2 → **Checkpoint B:** the safety core and security are tested (no UI yet). ✅
3. Phase 3 → **Checkpoint C:** a full Clean Up run on the fixture tree, then a read-only scan of the real machine. ✅
4. Phase 4 → **Checkpoint D:** Speed Up works on the real machine (toggle + undo verified). ✅
5. Phase 5 + 6 + 7 → **Checkpoint E:** V1 complete. ✅ Built, tested and documented; awaiting your sign-off.
