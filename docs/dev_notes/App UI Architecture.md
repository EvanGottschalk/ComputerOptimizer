# App UI Architecture

*Last updated: 2026-11-30 · Status: Planned (see `Plans/1 - Initial Development Plan.md`). Update this as screens are built.*

## 1. Layout

```
┌───────────┬──────────────────────────────────────────────────┐
│  SIDEBAR  │  SECTION HEADER  (title · tabs · primary action) │
│           ├──────────────────────────────────────────────────┤
│  ◈ Logo   │                                                  │
│           │                                                  │
│  ▣ Clean  │                 SECTION CONTENT                  │
│    Up     │                                                  │
│  ⚡ Speed  │                                                  │
│    Up     │                                                  │
│  ⚙ Settings│                                                 │
│           │                                                  │
│ ───────── │                                                  │
│ C: ▓▓▓░ 62%│                                                 │
└───────────┴──────────────────────────────────────────────────┘
         Overlays: Review & Clean drawer (right) · Confirm dialog · Toasts (bottom-right)
```

- **Sidebar** (persistent): logo, the three section links with an active indicator, a collapse toggle, and the **Disk Mini Meter** (system drive usage; clicking it goes to Clean Up › Overview).
- **Responsive:**
  - ≥ 1024px: full sidebar.
  - 640–1023px: icon rail with tooltips.
  - < 640px: top bar with section icons.
- The look is light-weight, clean, and futuristic. It uses a **dark theme by default** (Light is optional): frosted panels on a deep neutral background, one accent gradient for primary actions and the progress rings, and thin dividers. All tokens are in `config/ui_config.ts`.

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
```

Tabs are URL-driven (`?tab=`), so the browser back button and deep links work.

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
| Element | Triggered from | Leads to |
|---|---|---|
| Review & Clean drawer | Clean Up cards, Large Files selection, Speed Up Quick Wins | Confirm dialog → results → Activity |
| Confirm dialog | Any mutating action | Executes the action |
| Toasts (with Undo) | Startup toggle, power switch, clean results | Undo, or Settings › Activity |
| Disk Mini Meter | Sidebar | Clean Up › Overview |
| Stale-scan banner | Settings › Scanning change | Re-scan in Clean Up |
