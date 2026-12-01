# App Full Description

*Last updated: 2026-11-30 · Status: Planned. This describes V1 as designed in `Plans/1 - Initial Development Plan.md`. Update it as features ship.*

## What ComputerOptimizer Is

ComputerOptimizer helps people **free up disk space and make their computer feel faster without breaking anything**. It runs entirely on the user's own computer: they start it, and it opens in their web browser. Nothing is uploaded anywhere, and no account is needed.

Its defining trait is **safety**. Many "PC cleaner" tools delete aggressively, tweak the registry, or hide what they're doing. ComputerOptimizer takes the opposite approach:

- It shows exactly what is using space.
- It labels every suggestion as **Safe**, **Review**, or **Protected**.
- It moves files to the **Recycle Bin** instead of deleting them.
- It makes only small system changes that can be undone with one click.

## Who It's For and Why

- **Everyday users** whose drive is full or whose PC is slow, and who don't know what's safe to remove.
- **Power users / developers** who want a fast, filterable view of what is eating their disk (huge files, package caches, old installers) without hunting by hand.
- **Anyone cautious.** Every action is previewed, logged, and reversible.

## Sections

The app has a left sidebar with three sections.

### 1. Clean Up
An informative, filterable view of what takes up space, plus safe ways to reclaim it.

- **Scan:** the user picks drives or folders and presses Scan. The scan only reads (it never changes anything). It shows live progress and can be cancelled.
- **Overview:** shows how full each drive is, a headline of how much can be *safely* freed, and cards for common space-wasters:
  - **Temporary files:** leftovers that apps no longer need. *Safe.*
  - **Browser caches:** website files that browsers re-download as needed. Logins, history, and bookmarks are never touched. *Safe.*
  - **App caches:** known caches such as package-manager caches and crash dumps. *Safe.*
  - **Recycle Bin:** how much space already-"deleted" files still use. This is info only: the user empties the bin themselves in Windows.
  - **Old Downloads:** files in Downloads not opened in a long time. *Review.*
  - **Large files:** anything over a size threshold. *Review.*
  - **Installers & archives:** `.exe`/`.msi`/`.zip`/`.iso` files that are often no longer needed after installing. *Review.*
- **Explore:** a visual map (treemap) of folders sized by space used. Users click to drill in and find what's big.
- **Large Files:** a sortable table of the biggest files, filterable by size, type (video, archive, installer, disk image, …), age, location, and safety label.
- **Review & Clean:** before anything happens, the user sees the exact list and the total space freed, then confirms. Files go to the Recycle Bin, so they can be restored. Afterwards a summary shows what was freed, what was skipped (e.g., the file was in use), and what was blocked by safety rules.

**Safety guarantees:** System folders (Windows, Program Files, and similar) can never be removed through the app, even by mistake. Users can add their own protected folders.

### 2. Speed Up
Tools to make the computer feel faster, limited to safe, reversible changes.

- **System snapshot:** live CPU, memory, free disk space, and time since the last restart.
- **Quick Wins:** a short checklist of personalized suggestions, each with a one-click path to fix it:
  - "Restart — your PC has been up 19 days"
  - "Your system drive is 93% full — free up space"
  - "8 apps launch at startup — review them"
  - "Switch from Power saver to Balanced"
- **Startup Apps:** see which apps launch when the computer starts and how much they slow startup, and turn them off or on. This uses the same mechanism as Windows Task Manager, so it is fully reversible, and the app itself is not uninstalled or modified.
- **Processes:** see which running apps use the most CPU and memory, and end a misbehaving one. Critical system processes and security software are never offered for ending.

### 3. Settings
- **General:** theme (dark by default; light, or match Windows), size units, whether the browser opens automatically.
- **Scanning:** default locations to scan, folders to skip, and what counts as a "large" file or an "old" download.
- **Safety:** view the built-in protected locations, add your own, and choose a stricter confirmation (type a word before moving your own files).
- **Activity:** a history of everything the app has done (what, when, how much space), with **Undo** for reversible actions.
- **About:** version, where the app keeps its settings, and resetting to defaults.

## How Someone Uses It (Typical Session)
1. Run the app. It opens in the browser on the Clean Up section.
2. Press **Scan** on the main drive. A minute later the Overview shows "14.2 GB can be safely freed".
3. Click **Browser caches** → review → **Move to Recycle Bin**. That frees 3.1 GB.
4. Open **Large Files**, filter to Videos older than 1 year, pick a few old screen recordings, and clean them.
5. Go to **Speed Up**. Quick Wins suggests disabling 4 heavy startup apps, so they toggle them off.
6. Later, if they miss one, they go to **Settings › Activity** and click **Undo**.

## Platform
V1 targets **Windows 10/11**. The design allows macOS and Linux support later.
