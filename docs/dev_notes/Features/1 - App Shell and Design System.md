# 1 - App Shell and Design System

*Built in Phase 1 (2026-11-30). Plan: `Plans/1 - Initial Development Plan.md`.*

## What It Is (for users)

The frame every screen lives in, and the visual language the whole app speaks.

- **Sidebar** on the left with the three sections: **Clean up**, **Speed up**, **Settings**. The current section is marked with an accent bar and a highlighted icon.
- **Drive gauge** at the bottom of the sidebar. It's a vertical tube that fills with an iridescent "silicon wafer" gradient up to how full the system drive is, and shows used / total / free. The free-space text turns amber above 85% full and red above 95%. Clicking it opens Clean up. Since Phase 2 it reads real data from the local server (`useSystemDrive` → `/api/drives`). It shows "Reading drive usage…" while loading and "Drive usage is unavailable right now" if Windows doesn't answer.
- **Collapse toggle** (wide screens only) shrinks the sidebar to an icon rail. The choice is remembered in the browser.
- **Section header** on every section: a large title, a one-line description, optional actions (e.g. **Scan**), and **tabs**. Tabs live in the URL (`?tab=large-files`), so Back/Forward and bookmarks work. An unknown tab falls back to the first one.
- **Empty states** explain what each tab will show and how to get there. Every tab currently shows one, because the features behind them arrive in Phases 3–5.
- **Themes:** Dark (default), Light, and Match Windows, chosen in Settings › General. Since Phase 5 the saved choice is rendered by the server, so there's no flash. The design preview's switch only previews.
- **Responsive layout:**
  - Phones (< 640px): a top bar with the logo and section icons.
  - Tablets (640–1023px): an icon rail.
  - Desktops (≥ 1024px): the full sidebar.
- **Accessibility:**
  - "Skip to content" link.
  - A visible focus ring on everything.
  - ARIA labels on icon-only controls.
  - Safety ratings use an icon and a word, never colour alone.
  - Dialogs trap focus and close with Esc.
  - Reduced-motion users get no animation.
  - Controls are named by their visible words (e.g. the gauge reads "Drive C: 83% full …"; "End task" is read as "End task Notepad"). In icon-rail mode, text is visually hidden but still read aloud.
  - Every screen passes automated WCAG 2.1 AA checks (axe) in both themes (Phase 6).

### Design preview (hidden page)
`/preview` is not in the sidebar. It shows every shared component with sample data, plus a Dark/Light switch, so the look can be reviewed before real data exists. Its sample data lives in `config/ui_preview_samples.ts` and is used nowhere else.

## Design Language: "Cleanroom"

The concept is the dust-free room where chips are made: precise, calm, procedural. It fits an app whose promise is cleaning safely, step by step.

| Element | Choice | Why |
|---|---|---|
| Dark palette | Slate `#121821`, panels `#19212D`, lines `#263244`, ink `#E7ECF3` | Blue-slate rather than near-black: calmer and less generic. |
| Accent | UV-lamp periwinkle `#A99BFF` (light theme `#5B4BDB`) | Used for primary actions, focus, and the active nav. It never overlaps a safety colour. |
| Safety colours | Dark: Safe `#6FD6A4`, Review `#F0C462`, Protected `#8FA3BD`. Light (deepened in Phase 6 for contrast): `#0F6A45`, `#7A5200`, `#4A5C75` | Each one always comes with its own icon and word. |
| Text contrast | Muted `#A3AEC0` / faint `#8693A9` (dark); `#46526A` / `#58657B` (light) | Raised in Phase 6 so all text meets WCAG AA (4.5:1) on every surface. Checked automatically by axe. |
| Signature | Thin-film "wafer" gradient (teal → periwinkle → pink) | Reserved for the drive gauge and scan progress only. This is where the boldness goes. |
| Logo | A wafer outline with an orientation flat and a die grid (`WaferMark`) | Ties the brand to the concept. |
| Type | Archivo Variable, bundled locally via `@fontsource-variable/archivo` | Titles use the expanded width (125%); body uses normal width. Tabular numbers keep sizes aligned. Monospace is used only for file paths. |
| Radii | 14px panels, 8px controls, fully rounded chips | Corner radius follows hierarchy. |
| Motion | One orchestrated moment: the gauge fills on load. Otherwise only responses to actions (dialog pop, drawer slide, toast). | Restraint. All animation is disabled under `prefers-reduced-motion`. |
| Copy | Sentence case, plain verbs, buttons named after their action ("Move to Recycle Bin"), no all-caps labels | Clarity. |

## How It Works (technical)

### Tokens → CSS
1. `config/ui_config.ts` holds `THEMES` (colours per theme) and `TOKENS` (fonts, radii, widths, durations).
2. `src/lib/themeVars.ts › themeCss()` turns them into one stylesheet:
   - `:root{--co-…}` for the tokens
   - `:root[data-theme="dark"]{…}` and `:root[data-theme="light"]{…}` for the colours
3. `src/app/layout.tsx` injects that stylesheet in `<head>`. It also renders `data-theme` from the saved settings, and for "Match Windows" adds `themeInitScript(pref)` (`src/lib/themeScript.ts`), which resolves it before paint.
4. `src/app/globals.css` maps the variables to Tailwind tokens (`bg-panel`, `text-muted`, `border-line`, `rounded-panel`, …) and defines a few named styles: `.type-title`, `.type-heading`, `.film`, `.gauge-fill`, and the dialog/drawer/toast animations.

Switching theme is just changing the `data-theme` attribute on `<html>`.

**Convention:** Tailwind's built-in scale utilities (`p-4`, `text-sm`) may be used in components. Any custom value (colour, width, radius, font, duration) must come from `config/ui_config.ts`.

### Navigation config
- `SECTIONS` in `ui_config.ts` defines each section's route, icon key, and tab ids (in order).
- All copy (nav labels, titles, descriptions, tab labels, empty states) is in `SECTION_TEXT` / `NAV_TEXT` in `ui_text.ts`.
- `src/lib/sections.ts` provides `resolveTab()`, which validates `?tab=` against the section, and `sectionForPath()`, which finds the active section.

### Files
| File | Role |
|---|---|
| `src/components/shell/AppShell.tsx` | Skip link, `ToastProvider`, Sidebar + `<main id="content">`. Rendered by the root layout. |
| `src/components/shell/Sidebar.tsx` | Responsive nav. Uses CSS-only breakpoints plus a `data-collapsed` attribute. Labels become `sr-only` in rail mode so links keep their names. |
| `src/components/shell/useSidebarCollapsed.ts` | `useSyncExternalStore` over localStorage, so server render and hydration never mismatch. |
| `src/components/shell/DriveGauge.tsx` | The gauge. Takes `DriveUsage | null` (null = loading) and `unavailable`. |
| `src/components/shell/useSystemDrive.ts` | Reads the system drive from `/api/drives` once per page load (Phase 2). |
| `src/components/shell/SessionTokenMeta.tsx` | Puts the session token in `<head>` (Phase 2; see Feature 2). |
| `src/components/shell/WaferMark.tsx` | Logo SVG. |
| `src/components/shell/SectionHeader.tsx` | Title, description, actions, and URL tabs (links with `aria-current`). |
| `src/components/shell/SectionView.tsx` | Header plus the tab's content, or its empty state. Pages pass `content={{ tabId: <Node/> }}` as features land. |
| `src/components/shell/PageContainer.tsx` | Left-aligned content column. |
| `src/app/{clean-up,speed-up,settings}/page.tsx` | Section pages. `searchParams` is a Promise in Next 16. |
| `src/app/page.tsx` | Redirects `/` to `HOME_SECTION`. |
| `src/app/preview/page.tsx` + `src/components/preview/*` | The design preview page. |

### Shared components (`src/components/ui/`)
| Component | Notes |
|---|---|
| `Button` | Variants `primary` / `secondary` / `ghost` / `danger`, sizes `sm` / `md`, optional icon. |
| `Panel`, `StatCard`, `EmptyState` | Layout blocks. |
| `SafetyBadge` | Safe / Review / Protected chip, each with its own icon and word. The tooltip gives the description. |
| `SizeBar` | Label, size, and a bar relative to a max. |
| `ProgressRing` | Ring drawn with the thin-film gradient. `role="progressbar"`. |
| `ConfirmDialog` | Native `<dialog>`. Focus starts on **Cancel**. Tone is `primary` or `danger`. |
| `Drawer` | Native `<dialog>` docked right. Full width on phones. It's the base of the Phase 3 Review & Clean drawer. |
| `Toast` / `useToast()` | `aria-live` region, auto-dismiss (paused on hover/focus), at most 3, optional action (e.g. **Undo**). |
| `DataTable` | TanStack Table **v9** (`useTable` with an explicit `tableFeatures` registry) plus TanStack Virtual. Sorting, global filter, row selection (Shift-click selects ranges), optional expandable sub-rows (`getSubRows`; sorted within each level, kept open across data refreshes, and search matches a parent through its sub-rows), and virtualized rows, so only visible rows render. Columns are built with `dataTableColumns<T>()`; widths come from a CSS grid template. |
| `icons.tsx` | The single map of role → lucide icon. Config refers to icons by key. |
| `useDialog` | Drives a native `<dialog>` from a boolean, handling Esc and backdrop click. |

### Tests
- **Unit:** `tests/unit/format.test.ts` (bytes, percent, age), `sections.test.ts` (tab resolution, active section), and `config.test.ts` (theme parity, copy exists for every tab, theme CSS output).
- **E2E:** `tests/e2e/smoke.spec.ts` covers the home redirect, sidebar navigation with `aria-current`, URL tabs with fallback, the theme switch persisting across pages, and the phone top bar.

## Known Limits / Next
- The **Scan** button is disabled with an inline reason until Phase 3.
