# Tasks

## 1. Window splits

- [x] 1.1 `view.ts`: `splitIndex`, `fitSplits`, `screenOf`, `putSplit`, `leaveSplit`,
      `unsplit`, `dockSplit` with `MAX_SPLIT` (D2, D9). Verify: ui `view` tests
      `pick_outside_keeps_the_split`, `dock_moves_a_tab_between_splits`, `caps a split at four
      tabs`, `split_of_one_ends`, `closed_tab_leaves_its_split`.
- [x] 1.2 Storage under `terminescu.splits.<windowId>` with the shown tab; `readSplits` reads the
      old view key once (D3). Verify: ui test `old_view_becomes_one_shown_split`; e2e
      `split-row.spec.ts` "the window saves its splits with the shown tab".
- [x] 1.3 `App.tsx`: selection, pane click, docking, close, Hide from view and Show Alone read the
      splits; `fitView`'s swap goes (D1, D6). Verify: `split-view.spec.ts` updated for the
      lasting split, `dock.spec.ts` and `sidebar-drag.spec.ts` green.

## 2. Split row

- [x] 2.1 `drawnRows`: split rows at the first one-tab member's place in any order, folder-only
      splits before their first folder (D4). Verify: ui tests `split_row_takes_first_member_place`
      and "keeps a folder's tab in its folder".
- [x] 2.2 Cells: icon, name, activity and waiting marks, focus outline on the selected cell,
      icon-only under 56 px with the name in the tip; collapsed icons side by side (D5).
      Verify: `split-row.spec.ts` (waiting mark, collapsed sidebar), `split-view.spec.ts`
      (cells in area order, folder tab cell reads `›`).
- [x] 2.3 Row chords count drawn rows (D7). Verify: `split-row.spec.ts` "the row chords count the
      split row once and show its split".

## 3. Leaving and moving a split

- [x] 3.1 Remove from Split and Unsplit in the cell's sheet; the `unsplit` action on `⌃⌥⌘U`
      (D6). Verify: `split-row.spec.ts` "a cell's menu takes its row out" and "Unsplit from the
      chord"; Rust test `every_action_has_a_unique_id_a_known_menu_and_a_chord`.
- [x] 3.2 Drag a cell to a gap (D6). Verify: `split-row.spec.ts` "a cell dragged to a gap".
- [x] 3.3 The grip moves the whole split to a gap (D8). Verify: `split-row.spec.ts` "the split
      row's grip moves the whole split between rows".
- [x] 3.4 Four tabs at most (D9). Verify: `split-row.spec.ts` "a split holds four tabs at most".
- [x] 3.5 Review fixes (D10): a one-tab row's cell renames on a double-click; only a one-tab
      row's cell registers `side:<id>`; folder-only splits on one folder each get a row; saved
      splits are checked on load. Verify: ui tests "draws each folder-only split" and "reads a
      damaged value safely"; `split-row.spec.ts` "renames in its cell" and "a folder whose tab
      was in a split still moves by its own row".

## 4. Checks

- [x] 4.1 `pnpm check:rust`, `pnpm -r test`, the e2e suite, `openspec validate
      add-sidebar-split-pairs --strict`. Verify: all green.
- [ ] 4.2 Manual (owner): dock two rows, look at a third, come back; restart; unsplit; move the
      split by its grip. Note the result in the PR.
