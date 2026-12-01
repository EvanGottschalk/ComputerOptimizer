# App UI Architecture

*Last updated: 2026-12-01 · Status: **V1 complete:** shell, Clean Up, Speed Up and Settings are built, and every screen passes automated WCAG 2.1 AA checks in both themes (Phase 6). Keep this updated as screens change.*

## 1. Layout (built)

```
┌────────────────┬─────────────────────────────────────────────────────┐
│ ◈ Computer…    │  Clean up                       [reason]  [ Scan ]  │
│                │  See what fills your drives…                        │
│ ▌ Clean up     │  Overview   Explore   Large files                   │
│   Speed up     │  ─────────                                          │
│   Settings     │                                                     │
│                │  ┌ empty state / section content ────────────────┐  │
│                │  └───────────────────────────────────────────────┘  │
│  ▐█ C: 84%     │                                                     │
│  ▐█ 402 of 476 │                                                     │
│  ─────────────  │                                                    │
│  ⇤ Collapse    │                                                     │
└────────────────┴─────────────────────────────────────────────────────┘
   Overlays: Drawer (right) · Confirm dialog (centre) · Toasts (bottom-right)
```

- **Sidebar** (persistent, sticky):
  - The wafer logo and app name (links to `/clean-up`).
  - The three section links. The active one gets an accent bar, a highlighted icon, and `aria-current`.
  - The **drive gauge**: a vertical thin-film tube for the system drive, using real data from `/api/drives` (read once per page load by `useSystemDrive`). Clicking it goes to Clean up › Overview. While loading it shows "Reading drive usage…"; if the read fails it shows "Drive usage is unavailable right now".
  - The collapse toggle (≥ 1024px only, remembered in localStorage).
- **Responsive:**
  - ≥ 1024px: full sidebar (248px), collapsible to the rail.
  - 640–1023px: icon rail (76px) with tooltips. The gauge tube stays; its text hides.
  - < 640px: a top bar (60px) with the logo left and section icons right. The active one gets an underline on the bar edge. The gauge is hidden.
- **Section header:**
  - An expanded-width title, a one-line description, and optional actions on the right.
  - Underline tabs below, which scroll horizontally on narrow screens.
- **Look:** the "Cleanroom" design language, dark by default with an optional light theme. See `Features/1 - App Shell and Design System.md`. All tokens are in `config/ui_config.ts`.
- **Hidden route:** `/preview` (design review). It isn't linked from the sidebar, but it renders inside the shell.

## 2. Routes and Navigation Map

```
/                       → redirect → /clean-up
/clean-up               (tab via ?tab=)
   ├─ overview   (default)
   ├─ explore
   └─ large-files
/speed-up
   ├─ overview   (default)   — System snapshot + Quick Wins
   ├─ startup
   └─ processes
/settings
   ├─ general    (default)
   ├─ scanning
   ├─ safety
   ├─ activity
   └─ about
/preview                (hidden) design review: every component with sample data + theme switch
(any other address)     not-found screen with a link to Clean up; a screen that fails while
                        drawing shows "This screen ran into a problem" + Try again
```

Tabs are URL-driven (`?tab=`), so the browser back button and deep links work. An unknown or missing tab falls back to the section's first tab. Section and tab definitions live in `SECTIONS` (`config/ui_config.ts`).

## 3. Section Details and Connections

### 3.1 Clean Up — built (Phase 3)
Details are in `Features/3 - Clean Up.md`.

- **Header:**
  - A "What to scan" picker (**Your user folder**, or each drive) and **Scan** / **Scan again**.
  - While a scan runs, the picker becomes a progress ring, "Scanning", and **Cancel scan**.
- **Every tab before a scan finishes** (`ScanGate`) shows an invitation to scan, the live progress panel (files, size, current folder), or why the last scan stopped.
- **Overview:**
  - The scan time and totals.
  - The headline "**X can be freed safely**", how much more is in your own files, and a **Review safe items** button.
  - **Drive cards** (used / free bars).
  - **Category cards**: Temporary files, Browser caches, App caches and crash reports, Installers and archives, Old downloads, Large files, and Recycle Bin. Each shows its size, item count and Safety badge.
  - A card's **Review** opens the drawer for that category. The Large files card links to the **Large files** tab. The Recycle Bin card is info only, with no button.
- **Explore:**
  - Breadcrumbs, a **treemap** of the current folder, and a size list beside it.
  - Click a folder tile or row to go inside. Unscanned folders are dashed, with the reason.
  - **Show the largest files here** opens Large files with `?in=<folder>`.
- **Large files:**
  - Filters: size, type, last used, safety, plus the "In folder" chip from Explore, and search.
  - A virtualized, sortable table with multi-select. Protected rows can't be ticked.
  - A footer with the selected total and **Review selected**.
  - *Not built:* "Open containing folder" (future).
- **Review & Clean drawer:**
  - Items with checkboxes. Safe items start ticked; your own files don't, unless picked in Large files.
  - Size, path, last use, and Safety badge per item, plus a browser note when browser caches are included.
  - **Move to Recycle Bin** opens the **Confirm dialog**: danger tone and a warning line when your own files are included, with focus on Cancel.
  - A results view (freed, the count per outcome, and why each item wasn't moved), with **See activity** and **Done**. The screens refresh immediately.

### 3.2 Speed Up — built (Phase 4)
Details are in `Features/4 - Speed Up.md`.

- **Overview:**
  - **Right now** stat cards: Processor, Memory, Free on system drive, Running for. They refresh every 2 seconds while visible.
  - **Worth doing** (Quick wins). Each item has a button that goes straight to the fix:
    - Low disk → Clean Up
    - Safe-to-remove files → Clean Up with the Review panel open (`?review=safe`)
    - Startup bloat → Speed Up › Startup apps
    - Heavy app → Speed Up › Processes
    - Power saver → an inline switch to Balanced, with Undo
    - Restart → advice only
  - **Power plan** list: the active plan is marked, the others have "Use this plan" (with Undo).
- **Startup apps:**
  - A summary ("7 of 22 start with Windows") and a note that it works like Task Manager.
  - A table: app, publisher, command, started by, and the **switch**. Toggling shows a toast with **Undo**.
  - Machine-wide items show a lock and a disabled switch ("needs administrator rights").
- **Processes:**
  - A live table (name, process ID, processor %, memory), refreshed every 4 seconds.
  - **End task** shows only for eligible apps and goes through the Confirm dialog: danger tone, "cannot be undone", focus on Cancel.
  - *No user column:* owner lookups need admin rights.

### 3.3 Settings — built (Phase 5)
Details are in `Features/5 - Settings.md`. Every setting saves as soon as it changes (toast "Saved."). Rows are a label and explanation on the left, the control on the right (stacked on phones).

- **General:** theme (Dark / Light / Match Windows), size units (like Windows / like drive makers), open the browser on start (switch).
- **Scanning:** default scan locations and folders to skip (folder lists with Add / Remove), large-file size (MB), old-download age (days).
  - Changes mark the current scan as out of date, and Clean Up's Overview shows a reminder with **Scan again**.
  - *"Include hidden files" was dropped* (see the feature doc).
- **Safety:** your protected folders (folder list), confirmation (Standard / Strict: type "move" for your own files), and the built-in protected list (read-only chips).
- **Activity:** the history, newest first.
  - **Undo** on changes that can still be undone. Undone entries are marked.
  - Cleanups expand to list items and reasons.
  - **Show older** pages back.
  - Linked from the Review results.
- **About:** version, data folder, install folder, **Reset settings** (confirm dialog, recorded in Activity).

## 4. Cross-Cutting UI Elements

All built on `Drawer`, `ConfirmDialog` and `Toast`/`useToast` (`src/components/ui`).

| Element | Triggered from | Leads to |
|---|---|---|
| Review & Clean drawer | Clean Up cards and "Review safe items", Large Files selection, Speed Up Quick Win (`/clean-up?review=safe`) | Confirm dialog (typed word in Strict mode) → results → Activity |
| Confirm dialog | Move to Recycle Bin, End task, Reset settings | Executes the action (focus always starts on Cancel) |
| Toasts (with Undo) | Startup toggle, power plan switch; success/error notices everywhere | Undo |
| Drive gauge | Sidebar | Clean Up › Overview |
| Out-of-date scan notice | Settings › Scanning or Safety change | Scan again in Clean Up |
| Error / not-found screens | A screen failing while drawing; an unknown address | Try again / Clean up |
