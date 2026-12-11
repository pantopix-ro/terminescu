# Design

## Context

- The side-by-side view (tasks 8.71, 8.75) is one `View` per window in
  `packages/ui/src/view.ts`: a split tree whose leaves are tab ids. `App.tsx` keeps it in
  state and in localStorage under `terminescu.view.<windowId>` (`loadView`, `saveView`,
  `savedTabs`). The core never sees it.
- `fitView` puts the selected tab in the view: when it is not shown, it takes the place of the
  tab selected before. That rule makes a split last only until the next pick.
- `SideTabList.tsx` draws one `side-item` per side tab, in the list's order (`sort`, hand-sorted
  `manual` or another `SortMode`). It gets `open` (the shown tab ids) and marks shown rows and
  folder kids `open`; `app.css` lines 560-565 draw the open marks against the content.
- Dragging uses `@dnd-kit/core` 6.3.1. Gaps between rows take a dropped row in hand-sorted
  order only (task 8.72).
- `⌥⌘U` is taken in `packages/host/src/actions.json` (Toggle Diff Layout); `⌃⌥⌘U` is free.
- The pane splitter already uses the class `.split-row` (`SplitView.tsx`), so the sidebar's
  classes start with `side-split`.
- `pane-view` comes from `refine-pane-view-and-zoom`, merged but not archived; its Hide from
  the window and Show Alone act on the view and keep working on the shown split.

## Goals / Non-Goals

**Goals:**
- The list shows which tabs share the screen, as one row, the way Zen and Crest group a split.
- A split survives looking at another row.

**Non-Goals:**
- No core, SQLite or protocol change.
- No move of a split made of folder tabs only.

## Decisions

### D1. A split lasts until taken apart (owner, 2026-12-10)
The window keeps a list of splits. Picking a tab outside the shown split shows it alone.
Rejected: the split row mirrors the screen and the picked row swaps into it (today's rule).
The owner chose the lasting split; with the mirror, rows would jump in and out of the list on
every pick. Zen (`ZenViewSplitter.mjs`) and Crest (split-view guide) both keep the group.

### D2. Window state: `splits` plus `shown`
The window keeps `splits: View[]` and nothing else: since a tab is in one split at most, the
selected tab names what shows (`screenOf`: its split, else itself alone). Helpers in
`view.ts`: `splitIndex`, `fitSplits` (drops closed tabs), `putSplit`, `leaveSplit`, `unsplit`,
`dockSplit` (joins the target's split or starts one; takes the rows out of other splits first;
refuses past `MAX_SPLIT` = 4), `drawnRows` (D4) and `readSplits` (D3). `showBeside`, `hideRow`
and `composeView` stay and work on one split; `fitView`'s swap goes.
Rejected: a stored `shown` index. It duplicates the selection and can disagree with it.
Rejected: a `pinned` flag on the one view. It cannot hold two splits.

### D3. Storage: a new localStorage key, read the old one once
Splits go to `terminescu.splits.<windowId>` as `{ splits, shown }`, `shown` being the selected
tab when it is in a split, so a restart opens on it. When that key is absent and the old
`terminescu.view.<windowId>` holds a split, it becomes one split, shown on its first tab, and
the old key is removed. Rejected: a SQLite table. The view never left the webview, a window id
already scopes it, and a migration would add a core and protocol change for no reader.

### D4. The split row sits at its first member's place
The list is built in two steps: the sidebar order as today, then each split replaces its
earliest one-tab row, or, when every member is a folder's tab, takes the place of the earliest
folder. Later one-tab members are skipped. Folder tabs stay in their folders, marked open
(owner, 2026-12-10). This follows every `SortMode` without a stored position.
Rejected: a stored place for the split. It goes stale when the sort mode changes.

### D5. Cells
A split row is one `side-item` holding a flex row of cells, one per leaf, in the leaf order of
the tree (left to right, then top to bottom: `panesOf`). Cells share the width equally with a
1 px rule between them. Each cell is icon, name and marks; under 56 px a cell shows its icon
only and the name goes to the pixel tip. The row takes the need mark when any cell needs
attention. Collapsed: the icons sit side by side in the 80 px column.
Rejected: a stacked group with a header (Crest's look). The owner asked for side by side.

### D6. Leaving a split
Remove from Split and Unsplit in the cell's right-click sheet; Unsplit as the `unsplit` action
(`⌃⌥⌘U`, Shell menu, palette); a cell dragged to a gap; the tab closed. A one-tab row's cell
drags with that row's drag id (`side:<id>`), so every row drop of tasks 8.72 and 8.75 works
from a cell; a gap drop also takes it out of the split. Gaps take drops in hand-sorted order
only, as today. Hide from view and Show Alone take their tab out of the split too. When the
selected tab leaves or closes, the split's next tab takes the selection.

### D8. Moving a split row
The row's grip drags `splitrow:<anchor>`, which only lands on gaps. On release the one-tab
rows move one by one with `MoveSideTab`, each before the first row at or after the gap that is
not theirs, so they end up together in the split's order. No new core command.
Rejected: a core command that moves several side tabs. One more protocol command for a case
`MoveSideTab` already covers in two or three calls.

### D9. Four tabs at most
`dockSplit` refuses a fifth tab, and the dock preview shows it as too small, as for an area
too small to halve. Zen caps at four (`MAX_TABS = 4` in `ZenViewSplitter.mjs`), Crest at
"two to four live tabs". Cells stay readable in the 272 px sidebar.

### D7. Row chords count drawn rows
`⌃⌘1`-`⌃⌘9` (`side_1`-`side_9`) count rows as drawn, so a split row is one number and shows
its split, on the tab selected last when it is one of its tabs.
Rejected: counting side tabs. The numbers would skip on screen.

### D10. What the review found
- A one-tab row in a split is drawn only as its cell, so the cell takes the row's double-click
  rename. A folder's tab renames in its folder, or in the cell when the folder hides its tabs.
- Only a one-tab row's cell drags as `side:<id>`. A folder tab's cell used the folder's id, and
  dnd-kit keeps one node per id: unmounting the cell dropped the folder row's drag.
- Two splits of folder tabs only can start at the same folder; `drawnRows` draws both.
- `readSplits` keeps well-formed views only, each tab in one split, two to four tabs a split.

## Risks / Trade-offs

- A tab of a folder shows twice, in its folder and in the split row. The owner chose this to
  keep folders unchanged; the open mark ties the two.
- Four cells in a narrow sidebar fall back to icons, with names in the tip.
- `fitView` callers in `App.tsx` (selection, dock, close, palette) all change. The e2e specs
  `split-view.spec.ts` and `dock.spec.ts` encode the old swap rule and need updating.
