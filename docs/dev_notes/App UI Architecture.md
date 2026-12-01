# App UI Architecture

*Last updated: 2026-11-30 · Status: **Shell, navigation, tabs, and shared overlays are built (Phase 1). The drive gauge shows live data (Phase 2).** Every tab currently shows its empty state, and the section content below is still planned. Update this as screens are built.*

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
```

Tabs are URL-driven (`?tab=`), so the browser back button and deep links work. An unknown or missing tab falls back to the section's first tab. Section and tab definitions live in `SECTIONS` (`config/ui_config.ts`).

## 3. Section Details and Connections

### 3.1 Clean Up
- **Header:** title, tabs, a scan-root picker (drives / folders), and the primary **Scan** button. While a scan runs, the button becomes **Cancel** and shows a progress ring.
- **Overview:**
  - **Drive cards** (used / free bars).
  - **Reclaimable headline** ("12.4 GB can be safely freed").
  - **Category cards** (Temp, Browser caches, App caches, Recycle Bin, Old Downloads, Large files, Installers & archives). Each card shows its size, item count, and Safety badge.
  - Clicking a card opens the **Review & Clean drawer** pre-filtered to that category.
  - The "Large files" card opens the **Large Files** tab.
- **Explore:**
  - A **Treemap** of the current folder, with a breadcrumb trail and a sortable child list beside it.
  - Clicking a rectangle or row drills down.
  - The "Show largest files here" action opens **Large Files** filtered to that path.
- **Large Files:**
  - A filter bar: min size, file-type group, age, location, and safety level.
  - A virtualized, sortable table with multi-select, and an "Open containing folder" action per row.
  - A selection footer shows the total size and an **Add to Review** button, which opens the drawer.
- **Review & Clean drawer (shared overlay):**
  - The item list with checkboxes, Safety badges, and the total.
  - **Move to Recycle Bin**, which shows a **Confirm dialog** (a stronger confirmation if any "Review" items are included).
  - A results view (freed / skipped / blocked), with links to **Settings › Activity** and back to Overview, which re-runs the affected categories.
- **Recycle Bin card:** info only (size + item count). It has a hint to empty the bin in Windows and no action button.

### 3.2 Speed Up
- **Overview:**
  - **System snapshot** stat cards (CPU, Memory, System-drive free, Uptime), live while visible.
  - The **Quick Wins** checklist. Each item deep-links:
    - Low disk → Clean Up › Overview
    - Startup bloat → Speed Up › Startup
    - Heavy process → Speed Up › Processes
    - Temp bloat → the Review & Clean drawer with Safe items pre-selected
    - Power plan → an inline switch with Undo
- **Startup:**
  - A table of startup apps (name, publisher, source, impact, enabled toggle).
  - Toggling shows a toast with **Undo**.
  - Machine-wide (HKLM) items show a lock icon and an "Admin required" tooltip.
- **Processes:**
  - A live top-processes table (CPU %, memory, user).
  - **End task** shows only for eligible processes and goes through the Confirm dialog.

### 3.3 Settings
- **General:** theme, size units, auto-open browser.
- **Scanning:** default roots, excluded folders, large-file threshold, old-download age, include hidden files.
  - Changes here mark the current scan as "stale" and show a banner in Clean Up.
- **Safety:** the built-in protected list (read-only) and user-protected folders (add/remove).
- **Activity:** the log table. Rows with an undo token show **Undo**. File rows note that files are in the Recycle Bin. This tab is linked from the Review results and from toasts.
- **About:** version, data folder path, **Reset settings** (confirm dialog).

## 4. Cross-Cutting UI Elements

The building blocks for these (`Drawer`, `ConfirmDialog`, `Toast`/`useToast`) exist as of Phase 1. The flows that use them arrive in Phases 3–5.

| Element | Triggered from | Leads to |
|---|---|---|
| Review & Clean drawer | Clean Up cards, Large Files selection, Speed Up Quick Wins | Confirm dialog → results → Activity |
| Confirm dialog | Any mutating action | Executes the action |
| Toasts (with Undo) | Startup toggle, power switch, clean results | Undo, or Settings › Activity |
| Drive gauge | Sidebar | Clean Up › Overview |
| Stale-scan banner | Settings › Scanning change | Re-scan in Clean Up |
