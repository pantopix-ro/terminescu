# Proposal

## Why

Two tabs shown side by side (tasks 8.71, 8.75) stay at their own places in the sidebar, each
with an open mark. Nothing in the list shows which tabs belong together. The split also lasts
only until the next pick: a row picked in the sidebar takes the selected area's place, so the
pair is lost as soon as the person looks at a third row. Zen and Crest both keep a split as
one lasting group in their vertical tab list, and the owner wants the same.

## What Changes

- **Split row.** When a window shows two or more tabs side by side, the sidebar draws them as
  one row of cells, side by side, in the order of the areas on screen. The row sits at the
  place of its first member in the list. A one-tab row in the split leaves its own place. A
  folder's tab stays listed in its folder, marked open as today, and its cell reads
  `Folder › tab`.
- **BREAKING** (behaviour) **Lasting split.** A split is kept until the person takes it
  apart. Picking a row outside it shows that row alone; the split row stays in the sidebar,
  and a click on one of its cells shows the split again with that cell's area selected.
  Today the picked row takes the selected area's place (task 8.71).
- A window may keep several splits. A tab belongs to one split at most, and a split holds four
  tabs at most, as in Zen and Crest; a fifth drop shows the small preview and changes nothing.
- **Taking a split apart.** Each cell's right-click menu gains Remove from Split and Unsplit.
  New action **Unsplit** (`⌃⌥⌘U`, the Shell menu, the palette) ends the shown split. Dragging a
  cell to a gap between rows takes it out of the split and puts its row there. A split left
  with one tab ends, and that tab's row comes back to its place.
- **Moving a split.** The split row's grip drags the whole split to a gap between rows, in
  hand-sorted order: its one-tab rows move there together, in the split's order. Folders in
  the split stay where they are.
- Docking (task 8.71) is unchanged on screen: a row dropped on a pane's edge joins the shown
  split, or starts a new one with the shown tab. A tab dropped from another split leaves it.
- The collapsed sidebar shows a split's icons side by side in one row.
- A window's saved split from before this change opens as one lasting split, shown.

## Capabilities

### New Capabilities
- (none)

### Modified Capabilities
- `pane-view`: adds how the sidebar shows a split, how a split lasts across picks and
  restarts, and how a tab leaves it. `pane-view` is introduced by `refine-pane-view-and-zoom`
  (not archived yet), so this change adds requirements to it.

## Impact

- `packages/ui/src/view.ts`: a window keeps a list of splits in place of one view; the selected
  tab names what shows. `fitView` and its swap go.
- `packages/ui/src/SideTabList.tsx` and `apps/desktop/src/app.css`: the split row, its cells
  and grip, collapsed icons, drags out of a split.
- `apps/desktop/src/App.tsx`: selection, docking, menus, chords and Show Alone read the splits;
  storage moves to a new key and reads the old one once.
- `packages/host/src/actions.json`: the `unsplit` action.
- No core, SQLite or protocol change: the split stays in the window's localStorage, as today.
- Tests: ui `view` tests, `split-view.spec.ts`, `sidebar-drag.spec.ts`, a new
  `split-row.spec.ts`.

## Out of scope

- Grid layouts beyond what docking builds today.
- Moving a split made of folder tabs only: its row follows its first folder.

## Unresolved questions

- (none)
