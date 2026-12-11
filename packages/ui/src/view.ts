import { dockPlace, panesOf, removePane, rescale, splitAt, type DockSide, type Layout, type SideTab } from "@terminescu/host";

/**
 * The tabs a window shows side by side (tasks 8.71, 8.75): a split tree whose leaves are tab
 * ids, so two tabs of one folder can show at once. The window keeps it; the core never sees it.
 */
export type View = Layout;

export const rowsOf = (v: View | undefined): string[] => (v ? panesOf(v) : []);

const one = (row: string): View => ({ type: "pane", id: row });

/** The view with leaf `from` showing row `to` instead. */
export function replaceRow(v: View, from: string, to: string): View {
  if (v.type === "pane") return v.id === from ? one(to) : v;
  return { ...v, children: v.children.map((c) => replaceRow(c, from, to)) };
}

/** The view without `row`; undefined when it was the last one or never there. */
export function hideRow(v: View | undefined, row: string): View | undefined {
  if (!v) return undefined;
  const out = removePane(v, row);
  return out === undefined ? v : (out ?? undefined);
}

/**
 * The view with `rows` on `side` of the area showing `target`, sharing half of its share; a
 * folder's tabs come as several (task 8.75). A tab already shown moves there. Undefined when
 * `target` is not shown, is one of `rows`, or is too small to halve.
 */
export function showBeside(v: View | undefined, target: string, rows: readonly string[], side: DockSide, splitId: string): View | undefined {
  if (!rows.length || rows.includes(target)) return undefined;
  const base = rows.reduce<View | undefined>(hideRow, v) ?? one(target);
  const [dir, before] = dockPlace(side);
  const added: View = rows.length === 1 ? one(rows[0]!) : { type: "split", id: `${splitId}-in`, dir, children: rows.map(one), sizes: rescale(rows.map(() => 1)) };
  const out = splitAt(base, target, dir, before, added, splitId);
  return out === "small" ? undefined : out;
}

/**
 * One split tree for the whole window: each leaf of the view replaced by the layout its row
 * shows. A leaf with no layout leaves the tree.
 */
export function composeView(v: View, layoutOf: (row: string) => Layout | undefined): Layout | undefined {
  if (v.type === "pane") return layoutOf(v.id);
  const kept = v.children.map((c, i) => [composeView(c, layoutOf), v.sizes[i]!] as const).filter(([c]) => c);
  if (!kept.length) return undefined;
  if (kept.length === 1) return kept[0]![0];
  return { ...v, children: kept.map(([c]) => c!), sizes: rescale(kept.map(([, s]) => s)) };
}

/** A fresh id for a split of the view; core ids never start with `view-`. */
export const viewSplitId = () => `view-${Math.random().toString(36).slice(2, 10)}`;

/**
 * A folder's tabs for its pixel tip (task 8.74), one line each: the shown one marked `▸`, then
 * its name and its directory, so two tabs both named `zsh` tell apart.
 */
export function folderLines(tabs: readonly { id: string }[], shown: string | undefined, name: (id: string) => string, sub: Readonly<Record<string, string>>): string[] {
  return tabs.map((t) => [`${t.id === shown ? "▸" : " "} ${name(t.id)}`, sub[t.id]].filter(Boolean).join("  "));
}

/**
 * The splits a window keeps (add-sidebar-split-pairs D1, D2): each a view of two tabs or more,
 * kept until taken apart. A tab is in one split at most; the selected tab's split is the one on
 * screen, else the selected tab shows alone.
 */
export type Splits = readonly View[];

/** The most tabs one split holds, as in Zen and Crest; more would not fit the sidebar row. */
export const MAX_SPLIT = 4;

/** The index of the split holding `tab`, else -1. */
export const splitIndex = (s: Splits, tab: string | undefined): number => (tab ? s.findIndex((v) => rowsOf(v).includes(tab)) : -1);

/** The splits with a tab in one only (the first keeps it), and none under two tabs. */
export function pruneSplits(s: Splits): View[] {
  const seen = new Set<string>();
  const out: View[] = [];
  for (const v of s) {
    const kept = rowsOf(v).reduce<View | undefined>((acc, row) => (seen.has(row) ? hideRow(acc, row) : acc), v);
    const rows = rowsOf(kept);
    if (kept && rows.length > 1) {
      out.push(kept);
      rows.forEach((r) => seen.add(r));
    }
  }
  return out;
}

/** The splits without the tabs that left the window. Unchanged splits keep their identity. */
export function fitSplits(s: Splits, ids: readonly string[]): Splits {
  if (s.every((v) => rowsOf(v).every((r) => ids.includes(r)))) return s;
  return pruneSplits(s.map((v) => rowsOf(v).reduce<View | undefined>((acc, r) => (ids.includes(r) ? acc : hideRow(acc, r)), v)).filter((v): v is View => !!v));
}

/** What the window shows: the selected tab's split, else that tab alone. */
export function screenOf(s: Splits, active: string | undefined): View | undefined {
  const i = splitIndex(s, active);
  return i >= 0 ? s[i] : active ? one(active) : undefined;
}

/**
 * The splits with the one holding `at` replaced by `next`, at its place (a new split goes last).
 * The tabs of `next` leave every other split; `next` under two tabs ends the split.
 */
export function putSplit(s: Splits, at: string, next: View | undefined): View[] {
  const i = splitIndex(s, at);
  const rows = rowsOf(next);
  const rest = s.map((v, k) => (k === i ? undefined : rows.reduce<View | undefined>(hideRow, v)));
  if (next && rows.length > 1) {
    if (i >= 0) rest[i] = next;
    else rest.push(next);
  }
  return pruneSplits(rest.filter((v): v is View => !!v));
}

/** The splits with `tab` taken out of its split; a split left with one tab ends. */
export const leaveSplit = (s: Splits, tab: string): View[] => putSplit(s, tab, hideRow(s[splitIndex(s, tab)], tab));

/** The splits without the one holding `tab`. */
export const unsplit = (s: Splits, tab: string): View[] => pruneSplits(s.filter((_, k) => k !== splitIndex(s, tab)));

/**
 * `tab` docked on `side` of the shown tab `target` (D2): `rows` join `target`'s split, or start
 * one with it. Undefined when the area is too small or the split would pass `MAX_SPLIT`.
 */
export function dockSplit(s: Splits, target: string, rows: readonly string[], side: DockSide, splitId: string): View[] | undefined {
  const base = s[splitIndex(s, target)] ?? one(target);
  const next = showBeside(base, target, rows, side, splitId);
  if (!next || rowsOf(next).length > MAX_SPLIT) return undefined;
  return putSplit(s, target, next);
}

/** A sidebar row as drawn: a side tab, or a split's row at its first member's place (D4). */
export type Drawn =
  | { kind: "side"; side: SideTab; index: number }
  | { kind: "split"; tabs: readonly string[]; index: number; anchor: string; lone: readonly string[] };

/**
 * The sidebar's rows in `sides` order with each split drawn once (D4): at its earliest one-tab
 * row, whose place it takes, or, with folder tabs only, just before its earliest folder. Later
 * one-tab rows of a split are not drawn; folders always are. `index` is the side tab's place
 * in `sides`, which gaps drop at.
 */
export function drawnRows(sides: readonly SideTab[], splits: Splits): Drawn[] {
  const sideOf = (tab: string) => sides.find((s) => s.tabs.some((t) => t.id === tab));
  const isLone = (s: SideTab) => !s.folder && s.tabs.length === 1;
  // Splits of folder tabs only can share a first folder, so a row can anchor several splits.
  const anchors = new Map<string, { tabs: string[]; lone: string[]; folder: boolean }[]>();
  const hidden = new Set<string>();
  for (const v of splits) {
    const tabs = rowsOf(v).filter((t) => sideOf(t));
    if (tabs.length < 2) continue;
    const members = sides.filter((s) => s.tabs.some((t) => tabs.includes(t.id)));
    const lone = members.filter(isLone);
    const anchor = lone[0] ?? members[0]!;
    anchors.set(anchor.id, [...(anchors.get(anchor.id) ?? []), { tabs, lone: lone.map((s) => s.id), folder: !lone.length }]);
    lone.slice(1).forEach((s) => hidden.add(s.id));
  }
  const out: Drawn[] = [];
  sides.forEach((side, index) => {
    const here = anchors.get(side.id) ?? [];
    for (const a of here) out.push({ kind: "split", tabs: a.tabs, index, anchor: side.id, lone: a.lone });
    if ((!here.length || here.every((a) => a.folder)) && !hidden.has(side.id)) out.push({ kind: "side", side, index });
  });
  return out;
}

/** A window's splits as saved (D3): `shown` is the tab the window showed in a split, or null. */
export type SavedSplits = { splits: View[]; shown: string | null };

/** A well-formed view: a pane with an id, or a split whose sizes match its children. */
function isView(v: unknown): v is View {
  if (!v || typeof v !== "object") return false;
  const x = v as Record<string, unknown>;
  if (x.type === "pane") return typeof x.id === "string";
  return x.type === "split" && Array.isArray(x.children) && Array.isArray(x.sizes) && x.children.length === x.sizes.length && x.children.length > 0 && x.children.every(isView);
}

/** A view saved before task 8.75 holds row ids; each becomes that row's first tab. */
export function savedTabs(v: View | undefined, sides: readonly SideTab[]): View | undefined {
  return rowsOf(v).reduce<View | undefined>((out, id) => {
    const tab = sides.find((s) => s.id === id)?.tabs[0];
    return out && tab ? replaceRow(out, id, tab.id) : out;
  }, v);
}

/**
 * The splits a window saved (D3), from the parsed `terminescu.splits.*` value; without one, the
 * single view saved before D3 (`old`) becomes one split, shown.
 */
export function readSplits(saved: unknown, old: unknown, sides: readonly SideTab[]): SavedSplits {
  const s = saved as Partial<SavedSplits> | null;
  // Storage can hold anything: each tab in one split, two to MAX_SPLIT tabs a split.
  if (s && Array.isArray(s.splits))
    return { splits: pruneSplits(s.splits.filter(isView).filter((v) => rowsOf(v).length <= MAX_SPLIT)), shown: typeof s.shown === "string" ? s.shown : null };
  const v = isView(old) ? savedTabs(old, sides) : undefined;
  return v && v.type === "split" ? { splits: [v], shown: rowsOf(v)[0] ?? null } : { splits: [], shown: null };
}
