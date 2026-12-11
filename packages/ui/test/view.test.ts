import type { Layout } from "@terminescu/host";
import { describe, expect, it } from "vitest";
import type { SideTab } from "@terminescu/host";
import { composeView, dockSplit, readSplits, drawnRows, fitSplits, folderLines, hideRow, leaveSplit, putSplit, rowsOf, screenOf, showBeside, unsplit } from "../src/view";

// Tasks 8.71 and 8.75: the tabs a window shows side by side.

const leaf = (id: string): Layout => ({ type: "pane", id });
const pair: Layout = { type: "split", id: "view-1", dir: "row", children: [leaf("a"), leaf("b")], sizes: [500, 500] };

describe("the window's view", () => {
  it("puts a tab beside another, and moves a shown tab instead of showing it twice", () => {
    const v = showBeside(leaf("a"), "a", ["b"], "right", "view-1");
    expect(v).toEqual(pair);
    const moved = showBeside(v, "b", ["a"], "down", "view-2")!;
    expect(rowsOf(moved)).toEqual(["b", "a"]);
    expect(moved).toMatchObject({ dir: "column" });
    expect(showBeside(v, "a", ["a"], "left", "view-3")).toBeUndefined();
    expect(showBeside(v, "c", ["d"], "left", "view-3")).toBeUndefined();
    // An area under twice the smallest share cannot halve.
    const thin: Layout = { ...pair, sizes: [920, 80] };
    expect(showBeside(thin, "b", ["c"], "right", "view-4")).toBeUndefined();
  });

  it("puts a folder's tabs beside a tab, sharing half its area", () => {
    const v = showBeside(leaf("a"), "a", ["b", "c"], "right", "view-1")!;
    expect(rowsOf(v)).toEqual(["a", "b", "c"]);
    expect(v).toMatchObject({ dir: "row", sizes: [500, 250, 250] });
    // A folder holding the target cannot go beside it.
    expect(showBeside(v, "b", ["b", "c"], "left", "view-2")).toBeUndefined();
    const down = showBeside(leaf("a"), "a", ["b", "c"], "down", "view-3")!;
    expect(down).toMatchObject({ dir: "column" });
  });

  it("hides a row, and the last one leaves no view", () => {
    expect(rowsOf(hideRow(pair, "b"))).toEqual(["a"]);
    expect(hideRow(leaf("a"), "a")).toBeUndefined();
  });

  it("joins the rows' layouts into one tree, skipping a row with none", () => {
    const tab: Layout = { type: "split", id: "s", dir: "column", children: [leaf("p1"), leaf("p2")], sizes: [500, 500] };
    const all = composeView(pair, (row) => (row === "a" ? tab : leaf("p3")));
    expect(all).toEqual({ ...pair, children: [tab, leaf("p3")] });
    expect(composeView(pair, (row) => (row === "a" ? tab : undefined))).toEqual(tab);
  });

  it("lists a folder's tabs with their directories, the shown one marked", () => {
    const lines = folderLines([{ id: "t1" }, { id: "t2" }], "t2", () => "zsh", { t1: "~/work/api", t2: "~/work/web · npm" });
    expect(lines).toEqual(["  zsh  ~/work/api", "▸ zsh  ~/work/web · npm"]);
    expect(folderLines([{ id: "t1" }], undefined, () => "zsh", {})).toEqual(["  zsh"]);
  });
});

// add-sidebar-split-pairs: the splits a window keeps.
const split = (id: string, ...rows: string[]): Layout => ({ type: "split", id, dir: "row", children: rows.map(leaf), sizes: rows.map(() => 1000 / rows.length) });

describe("the window's splits", () => {
  it("pick_outside_keeps_the_split: a tab outside shows alone, the split stays", () => {
    const s = [split("v1", "a", "b")];
    expect(screenOf(s, "c")).toEqual(leaf("c"));
    expect(screenOf(s, "b")).toBe(s[0]);
    expect(screenOf([], undefined)).toBeUndefined();
  });

  it("dock_moves_a_tab_between_splits: a docked tab leaves its old split, which ends", () => {
    const s = [split("v1", "a", "b"), split("v2", "c", "d")];
    const out = dockSplit(s, "c", ["b"], "right", "v3")!;
    expect(out.map(rowsOf)).toEqual([["c", "b", "d"]]);
    // Docking beside a tab alone starts a split, last.
    expect(dockSplit(s, "e", ["f"], "left", "v4")!.map(rowsOf)).toEqual([["a", "b"], ["c", "d"], ["f", "e"]]);
  });

  it("caps a split at four tabs", () => {
    const s = [split("v1", "a", "b", "c", "d")];
    expect(dockSplit(s, "a", ["e"], "right", "v2")).toBeUndefined();
  });

  it("split_of_one_ends: Remove from Split and Unsplit", () => {
    const s = [split("v1", "a", "b", "c")];
    expect(leaveSplit(s, "c").map(rowsOf)).toEqual([["a", "b"]]);
    expect(leaveSplit(leaveSplit(s, "c"), "b")).toEqual([]);
    expect(unsplit(s, "b")).toEqual([]);
    expect(leaveSplit(s, "z").map(rowsOf)).toEqual([["a", "b", "c"]]);
  });

  it("closed_tab_leaves_its_split, and an unchanged list keeps its identity", () => {
    const s = [split("v1", "a", "b"), split("v2", "c", "d", "e")];
    expect(fitSplits(s, ["a", "b", "c", "d", "e"])).toBe(s);
    expect(fitSplits(s, ["a", "c", "d"]).map(rowsOf)).toEqual([["c", "d"]]);
  });

  it("replaces a split in place, and a tab sits in one split only", () => {
    const s = [split("v1", "a", "b"), split("v2", "c", "d")];
    expect(putSplit(s, "a", split("v1", "a", "c")).map(rowsOf)).toEqual([["a", "c"]]);
  });
});

const side = (id: string, tabs: string[], folder = false): SideTab => ({ id, tabs: tabs.map((t) => ({ id: t })), ...(folder ? { folder: true } : {}) }) as unknown as SideTab;

describe("the sidebar's drawn rows", () => {
  const sides = [side("S1", ["a"]), side("S2", ["b"]), side("F", ["f1", "f2"], true), side("S3", ["c"])];
  const kinds = (rows: ReturnType<typeof drawnRows>) => rows.map((r) => (r.kind === "side" ? r.side.id : `[${r.tabs.join(" ")}]@${r.anchor}`));

  it("split_row_takes_first_member_place: one-tab rows fold into the split at the first", () => {
    expect(kinds(drawnRows(sides, [split("v", "c", "a")]))).toEqual(["[c a]@S1", "S2", "F"]);
    // Another order (any sort mode) moves the split row with its first member.
    const sorted = [sides[3]!, sides[2]!, sides[1]!, sides[0]!];
    expect(kinds(drawnRows(sorted, [split("v", "c", "a")]))).toEqual(["[c a]@S3", "F", "S2"]);
  });

  it("keeps a folder's tab in its folder, and a folder-only split sits before the folder", () => {
    expect(kinds(drawnRows(sides, [split("v", "f1", "b")]))).toEqual(["S1", "[f1 b]@S2", "F", "S3"]);
    expect(kinds(drawnRows(sides, [split("v", "f1", "f2")]))).toEqual(["S1", "S2", "[f1 f2]@F", "F", "S3"]);
    expect(drawnRows(sides, [split("v", "f1", "b")])[1]).toMatchObject({ index: 1, lone: ["S2"] });
  });

  it("draws each folder-only split, also when two start at the same folder", () => {
    const two = [side("F", ["f1", "f2"], true), side("G", ["g1", "g2"], true)];
    expect(kinds(drawnRows(two, [split("v1", "f1", "g1"), split("v2", "f2", "g2")]))).toEqual(["[f1 g1]@F", "[f2 g2]@F", "F", "G"]);
  });
});

describe("the saved splits", () => {
  it("old_view_becomes_one_shown_split, with row ids read as their first tab", () => {
    const sides = [side("S1", ["a"]), side("S2", ["b"])];
    const old = split("v", "S1", "S2");
    expect(readSplits(null, old, sides)).toEqual({ splits: [split("v", "a", "b")], shown: "a" });
    expect(readSplits(null, leaf("a"), sides)).toEqual({ splits: [], shown: null });
    expect(readSplits({ splits: [split("v", "a", "b"), "junk"], shown: 3 }, old, sides)).toEqual({ splits: [split("v", "a", "b")], shown: null });
  });

  it("reads a damaged value safely: one split per tab, two to four tabs, well-formed only", () => {
    const sides = [side("S1", ["a"])];
    const read = (splits: unknown[]) => readSplits({ splits, shown: "a" }, null, sides).splits.map(rowsOf);
    expect(read([split("v1", "a", "b"), split("v2", "a", "c")])).toEqual([["a", "b"]]);
    expect(read([leaf("a"), split("v3", "a", "b", "c", "d", "e")])).toEqual([]);
    expect(read([{ type: "split", id: "v4" }, { type: "split", id: "v5", children: [leaf("a")], sizes: [] }])).toEqual([]);
  });
});
