# Spec Delta

## ADDED Requirements

### Requirement: Split row in the sidebar
When a window keeps tabs side by side, the sidebar SHALL show them as one split row whose
cells sit side by side, in the order of the areas on screen (left to right, then top to
bottom). The split row SHALL sit at the place of its first member in the list's current
order. A one-tab row in the split SHALL leave its own place. A folder's tab in the split SHALL
stay listed in its folder, marked open.

#### Scenario: Two rows docked
- **WHEN** the person drops the row `api` on the right edge of the shown row `web`, with `web` above `api` in the list
- **THEN** the sidebar shows one row at `web`'s place with the cells `web` and `api` side by side, and `api`'s own place is gone

### Requirement: Split cells
Each cell SHALL carry its tab's icon, name, activity and waiting marks; a folder's tab SHALL
read `Folder › tab`. The cell of the selected area SHALL wear the focus outline while the
split is shown. A cell too narrow for a name SHALL show the icon only, with the name in the
tip. A double-click on the name of a one-tab row's cell SHALL rename that tab.

#### Scenario: A folder's tab in a split
- **WHEN** the tab `logs` of the folder `acme` shows beside the row `web`
- **THEN** the split row has the cells `web` and `acme › logs`, and `acme` still lists `logs`, marked open

#### Scenario: Waiting mark on a cell
- **WHEN** the Claude session in `api` waits for an answer while `api` is in a split
- **THEN** `api`'s cell carries the waiting mark and the split row carries the row need mark

#### Scenario: Collapsed sidebar
- **WHEN** the sidebar is collapsed and the window keeps `web` and `api` side by side
- **THEN** one icon row shows both icons side by side, and its tip lists both names

### Requirement: A split lasts until taken apart
A split SHALL last until the person takes it apart, across picks and restarts, per window.
Picking a row or tab outside the shown split SHALL show it alone and keep the split row in the
sidebar. A click on a split cell SHALL show the split with that cell's area selected; a click
on a pane SHALL select its area.

#### Scenario: Look at a third row and come back
- **WHEN** `web` and `api` show side by side, the person picks the row `db`, then clicks `api`'s cell
- **THEN** `db` fills the window while the split row stays, and the click shows `web` and `api` again with `api` selected

#### Scenario: Restart keeps the split
- **WHEN** the app restarts with a window that kept `web` and `api` as a split
- **THEN** the window opens with the same split row, and the split shown if it was shown

#### Scenario: Saved view from before
- **WHEN** a window saved a side-by-side view before this change
- **THEN** it opens with that view as one split, shown

### Requirement: Dock into a split
A window MAY keep several splits, and a tab SHALL belong to one split at most. A split SHALL
hold four tabs at most. A row dropped on a pane's edge SHALL join the shown split, or start a
new split with the shown tab, and SHALL leave any split it was in before.

#### Scenario: A fifth tab
- **WHEN** the shown split holds four tabs and the person drags a fifth row to a pane's edge
- **THEN** the preview shows the area as too small, and on release nothing changes

#### Scenario: A row moves from one split to another
- **WHEN** `api` is in the split with `web`, and the person drops `api` on the edge of the shown split of `db` and `docs`
- **THEN** `api` joins `db` and `docs`, the split of `web` ends, and `web` is back at its own place

### Requirement: Take a tab out of a split
A cell's right-click menu SHALL offer Remove from Split and Unsplit. Unsplit SHALL also be an
app action on `⌃⌥⌘U`, in the Shell menu and in the palette. Dragging a cell to a gap between rows SHALL take it out of the
split and put its row at that gap, in hand-sorted order. Closing a member's tab SHALL take it
out. A split left with one tab SHALL end, and that tab's row SHALL be back at its own place.
Leaving a split SHALL stop no process.

#### Scenario: Remove from Split
- **WHEN** the split holds `web`, `api` and `db`, and the person picks Remove from Split on `db`'s cell
- **THEN** the split shows `web` and `api`, `db` is back at its own place and keeps running

#### Scenario: Unsplit
- **WHEN** the person picks Unsplit on the split of `web` and `api`
- **THEN** the split row is gone, `web` and `api` are back at their places, and the selected one fills the window

#### Scenario: Drag a cell out
- **WHEN** the person drags `api`'s cell to the gap below the row `db`, in hand-sorted order
- **THEN** `api` leaves the split and its row sits below `db`

### Requirement: Move a split row
The split row SHALL carry a grip that drags the whole split to a gap between rows, in
hand-sorted order. Its one-tab rows SHALL move to that gap together, in the split's order;
folders in the split SHALL stay where they are. The `⌃⌘1`-`⌃⌘9` row chords SHALL count the
rows as drawn, so a split row is one number and shows its split.

#### Scenario: Move the split below a row
- **WHEN** the list is `web`, `api`, `db`, with `web` and `api` a split, and the person drags the split's grip to the gap below `db`
- **THEN** the list is `db`, then the split of `web` and `api`

#### Scenario: Row chord on a split
- **WHEN** the split row is the first row and the person presses `⌃⌘1`
- **THEN** the split shows, on the tab selected last when that is one of its tabs
