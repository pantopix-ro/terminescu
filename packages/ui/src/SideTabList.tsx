import type { LiveTab } from "./subtitles";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { leaf, panesOf, type AgentView, type Icon, type Neon, type Shown, type SideTab, type Tab } from "@terminescu/host";
import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { actClass, type Activities, type Activity } from "./activity";
import { DOT, tabAgent, type Agents } from "./agents";
import { StatusChip } from "./StatusChip";
import { chipOf, rowStyle, type Builtins, type Chip, type SortMode } from "./status";
import { NewMenu, type NewMenuItem } from "./NewMenu";
import { PluginItems } from "./PluginItems";
import type { RenderItem } from "@terminescu/plugin-api";
import { ShellPicker, usePicker } from "./ShellPicker";
import { Tip, useTip } from "./Tip";
import { defaultChord, useChord, useChordOf, withChord } from "./chords";
import { drawnRows, type Splits } from "./view";

type Tips = ReturnType<typeof useTip>;
type Picker = ReturnType<typeof usePicker>;

export interface SideTabListProps {
  sideTabs: SideTab[];
  activeId: string | undefined;
  activeTabId: string | undefined;
  onSelect(sideTabId: string): void;
  onSelectTab(sideTabId: string, tabId: string): void;
  onNew(): void;
  /** The + menu's Text: a new side tab that holds an untitled text (task 8.59). */
  onNewText?(): void;
  /** `+ ▾` › Folder: an empty folder (task 8.91). */
  onNewFolder?(): void;
  /** The plugins' entries in the + menu, after Terminal and Text. */
  newExtra?: readonly NewMenuItem[];
  /** The small + under a folder's last tab: a new tab in that folder (task 8.59). */
  onNewTab?(sideTabId: string): void;
  /** A tab is being dragged: show the drop targets (task 3.2). */
  dragging: boolean;
  /** The side tab being dragged onto another to merge (D5); rows become the only targets. */
  draggingSide?: string;
  /** The tab being dragged, from the tab bar or a folder, for where a listed tab's drop line goes. */
  draggingTab?: string;
  /**
   * The tabs the main area shows side by side (tasks 8.71, 8.75). With two or more, each, and
   * the row holding it, is marked open and the selected one takes the focus border.
   */
  open?: readonly string[];
  /** The splits the window keeps: each is drawn as one row of cells (add-sidebar-split-pairs). */
  splits?: Splits;
  /** A folder to open: a row just dropped on a row shows its new folder open (task 8.80). */
  reveal?: { id: string };
  /** Claude sessions by pane: a side tab with one waiting gets the amber marker (D34). */
  agents?: Agents;
  /** Shown statuses by tab and side tab id (D15). */
  statuses?: Readonly<Record<string, Shown>>;
  builtins?: Builtins;
  /** The order `sideTabs` comes in; drops between rows only make sense in manual order. */
  sort?: SortMode;
  /** Text panes' documents, for tab names. */
  docs?: DocMarks;
  /** Each tab's live subtitle by tab id: path, then program or Claude's title (task 8.30). */
  subtitles?: Readonly<Record<string, string>>;
  /** What runs in each tab, by tab id: icons blink, and bounce while Claude waits (task 8.54). */
  activity?: Activities;
  /** A right click, Shift F10 or the menu key on a row (task 8.7), or a right click under the rows, at a window point. */
  onMenu?(at: { x: number; y: number }, target: MenuTarget): void;
  /** The side tab or tab id whose name is being edited in place. */
  renaming?: string;
  /** A new name, or null to go back to the generated one. */
  onRename?(id: string, title: string | null): void;
  onRenameEnd?(): void;
  /** A double click on a side tab's or a tab's name: edit it in place. */
  onRenameStart?(id: string): void;
  /** A click on a status chip, at a window point: pick that side tab's status, or its tab's. */
  onStatus?(sideTabId: string, tabId: string | undefined, at: { x: number; y: number }): void;
  /** A double click on a side tab's or a tab's icon, at a window point: pick another (task 8.16). */
  onIconPick?(id: string, at: { x: number; y: number }): void;
  /** Only the rows' icons show; hovering one shows its name and status (task 8.23). */
  collapsed?: boolean;
  /** What the enabled plugins show on each row and each listed tab, composed (D7). */
  decorate?: Decorate;
}

/** The composed plugin items of a row and of a tab. */
export interface Decorate {
  row(side: SideTab): readonly RenderItem[];
  tab(side: SideTab, tabId: string): readonly RenderItem[];
}

/** Where an icon picker opens: under the double-clicked icon. */
export const pickAt = (e: MouseEvent) => {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  return { x: r.left, y: r.bottom + 4 };
};

/**
 * A status chip that opens the quick status list. It stops the pointer and key events so the
 * row neither starts a drag nor selects itself.
 */
function ChipButton({ chip, label, why, onClick }: { chip: Chip; label: string; why?: string; onClick?(at: { x: number; y: number }): void }) {
  if (!onClick) return <StatusChip chip={chip} title={why} />;
  return (
    <button
      type="button"
      className="chip-btn"
      aria-label={label}
      title={why ?? "Set status"}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClick(pickAt(e));
      }}
    >
      <StatusChip chip={chip} />
    </button>
  );
}

/** What a sidebar right click was on. */
export type MenuTarget = { kind: "side"; sideTabId: string } | { kind: "tab"; sideTabId: string; tabId: string } | { kind: "list" };

/** The point a menu opens at: the click, or under the row for the keyboard. */
function menuAt(e: MouseEvent | KeyboardEvent): { x: number; y: number } {
  if ("clientX" in e && e.type === "contextmenu" && (e.clientX || e.clientY)) return { x: e.clientX, y: e.clientY };
  const r = (e.currentTarget as Element).getBoundingClientRect();
  return { x: r.left + 16, y: r.bottom };
}

const menuKey = (e: KeyboardEvent) => e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey);

/**
 * A name edited in place: Enter or leaving the field saves, Esc keeps the old one. In the
 * sidebar it is a block over the whole row that wraps a long name (task 8.89).
 */
export function RenameInput({ value, label, block = false, onDone, onCancel }: { value: string; label: string; block?: boolean; onDone(v: string): void; onCancel(): void }) {
  const [text, setText] = useState(value);
  // Esc and Enter end the edit once; the blur that follows must not save again.
  const [ended, setEnded] = useState(false);
  const end = (save: boolean) => {
    if (ended) return;
    setEnded(true);
    if (save) onDone(text);
    else onCancel();
  };
  const Field = block ? "textarea" : "input";
  return (
    <Field
      className={`ao-input side-rename${block ? " block" : ""}`}
      aria-label={label}
      value={text}
      autoFocus
      spellCheck={false}
      {...(block ? { rows: 3 } : {})}
      onFocus={(e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => e.currentTarget.select()}
      // A name is one line: a pasted line break becomes a space.
      onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(e.target.value.replace(/[\r\n]+/g, " "))}
      // The row drags and selects on these; typing a name does neither.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e: React.KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          end(true);
        } else if (e.key === "Escape") end(false);
      }}
      onBlur={() => end(true)}
    />
  );
}

/** A row holding two tabs or more, or one made as a folder from the + (task 8.91). */
export const isFolder = (s: SideTab): boolean => !!s.folder || s.tabs.length > 1;

/** A row that is its one tab (task 8.89); a folder's only tab stays a tab of the folder. */
export const loneTab = (s: SideTab): Tab | undefined => (!s.folder && s.tabs.length === 1 ? s.tabs[0] : undefined);

/**
 * A side tab's name: a one-tab row's tab title (task 8.89), else its own title, else its animal
 * once it is a folder (task 8.60), else its first tab's name.
 */
export function sideTabName(s: SideTab, docs: DocMarks = {}): string {
  const lone = loneTab(s);
  if (lone?.title) return lone.title;
  if (s.title) return s.title;
  if (isFolder(s) && s.name) return s.name;
  return s.tabs[0] ? tabName(s.tabs[0], docs) : "shell";
}

/**
 * Text panes' documents by id: the title a tab shows, whether edits are unsaved and whether a
 * `terminescu edit --wait` call waits on it (D27).
 */
export type DocMarks = Readonly<Record<string, { title: string; dirty: boolean; request?: boolean }>>;

const docsOf = (t: Tab): string[] => panesOf(t.layout).flatMap((p) => leaf(t.layout, p)?.doc ?? []);

/** A tab's name: its own title, else its first document's title, else its terminal's live name (task 8.62). */
export const tabName = (t: Tab, docs: DocMarks = {}) => t.title ?? docsOf(t).map((d) => docs[d]?.title).find(Boolean) ?? (t as LiveTab).live ?? "shell";

/** A name with its live subtitle, for a tooltip: `npm · ~/work/api`. */
export const withSub = (name: string, sub: string | undefined) => (sub ? `${name} · ${sub}` : name);

/** A tab holds a document with unsaved edits. */
export const tabDirty = (t: Tab, docs: DocMarks = {}) => docsOf(t).some((d) => docs[d]?.dirty);

/** A tab holds a document a program waits on: it needs the person, as a waiting Claude does. */
export const tabRequest = (t: Tab, docs: DocMarks = {}) => docsOf(t).some((d) => docs[d]?.request);

/**
 * `⌘1` to `⌘8` for the first tabs, `⌘9` for the last one, as the Window menu does; `chordOf`
 * reads each as bound now.
 */
export function tabChord(i: number, count: number, chordOf: (id: string) => string | undefined = defaultChord): string | undefined {
  if (i === count - 1 && count > 1) return chordOf("tab_9");
  return i < 8 ? chordOf(`tab_${i + 1}`) : undefined;
}

/** Drop ids: into a side tab, into the gap before side tab `i`, or after the last one. */
export const dropInto = (sideTabId: string) => `into:${sideTabId}`;
export const dropGap = (index: number) => `gap:${index}`;
/** Drag id of a side tab row, dropped onto another row to merge (D5). */
export const dragSide = (sideTabId: string) => `side:${sideTabId}`;
/** Drag id of a whole split row, by its first one-tab row; it only moves between rows. */
export const dragSplit = (anchor: string) => `splitrow:${anchor}`;
export const DROP_END = "gap:end";
/**
 * Drag and drop id of a tab listed under its folder (task 8.70). It differs from the tab id the
 * tab bar uses, since the active folder shows the same tab in both places.
 */
export const dragKid = (tabId: string) => `kid:${tabId}`;
/** The tab a drag or drop id stands for: a listed tab's, or the tab bar's own tab id. */
export const tabOfDrag = (id: string) => (id.startsWith("kid:") ? id.slice(4) : id);

function Gap({ index, dragging, end, skip }: { index: number; dragging: boolean; end?: boolean; skip?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: end ? DROP_END : dropGap(index), disabled: !dragging || skip });
  if (end) {
    return (
      <div ref={setNodeRef} className="ao-drop side-end" hidden={!dragging}>
        New side tab
      </div>
    );
  }
  return (
    <div ref={setNodeRef} className="side-gap" data-gap={index}>
      {isOver && !skip && <div className="ao-drop-line" />}
    </div>
  );
}

function Row(props: {
  side: SideTab;
  index: number;
  active: boolean;
  expanded: boolean;
  activeTabId: string | undefined;
  /** The tabs shown side by side, when two or more are. */
  shown: readonly string[];
  dragging: boolean;
  draggingSide: string | undefined;
  draggingTab: string | undefined;
  agents: Agents;
  statuses: Readonly<Record<string, Shown>>;
  builtins: Builtins;
  docs: DocMarks;
  subtitles: Readonly<Record<string, string>>;
  activity: Activities;
  onSelect(): void;
  onSelectTab(tabId: string): void;
  onToggle(): void;
  onNewTab?(sideTabId: string): void;
  onMenu?(at: { x: number; y: number }, target: MenuTarget): void;
  renaming?: string;
  onRename?(id: string, title: string | null): void;
  onRenameEnd?(): void;
  onRenameStart?(id: string): void;
  onStatus?(sideTabId: string, tabId: string | undefined, at: { x: number; y: number }): void;
  onIconPick?(id: string, at: { x: number; y: number }): void;
  collapsed: boolean;
  tips: Tips;
  picker: Picker;
  decorate: Decorate | undefined;
}) {
  const { side, active, expanded, dragging, agents, statuses, builtins, docs, collapsed, tips, picker } = props;
  const name = sideTabName(side, docs);
  // A row with one tab is that tab: it shows the tab's own status once the tab has one (task 8.89).
  const lone = loneTab(side);
  const shown = (lone?.status && statuses[lone.id]) || statuses[side.id];
  const need = shown?.waiting || side.tabs.some((t) => tabAgent(t, agents)?.state === "waiting" || tabRequest(t, docs));
  const chip = chipOf(shown, builtins);
  // What a waiting agent waits on, for the amber chip's tip.
  const why = side.tabs.map((t) => tabAgent(t, agents)).find((a) => a?.state === "waiting")?.reason ?? undefined;
  const { draggingSide, draggingTab } = props;
  // A tab drops into any row but its own; one from another window into any but the active
  // one. A side tab merges into any row but itself.
  const own = draggingTab ? side.tabs.some((t) => t.id === draggingTab) : active;
  const { setNodeRef, isOver } = useDroppable({
    id: dropInto(side.id),
    disabled: !dragging || (draggingSide ? draggingSide === side.id : own),
  });
  const drag = useDraggable({ id: dragSide(side.id) });
  const folder = isFolder(side);
  const empty = side.tabs.length === 0;
  // A row with one tab is one line, as a folder's tab (task 8.77).
  const single = !folder && !collapsed;
  const only = side.tabs[0];
  // A folder stays open or closed as the person left it; it starts open (task 8.57).
  const open = folder && expanded && !collapsed;
  // A status background tints the row; otherwise the active row takes the raised panel. The
  // row's own neon (task 8.25) paints the edge and the icon and washes 12% into that
  // background (the Wash board); the status keeps its chip.
  const look = rowStyle(shown?.look, "st");
  const ground = look["--st-bg"] ?? (active ? "var(--panel-2)" : "var(--panel)");
  // A row with one tab wears that tab's neon, so it matches the tab bar (task 8.51); a folder
  // keeps its own and each tab under it wears its own.
  const accent = (!folder && side.tabs[0]?.accent) || side.accent;
  const neon = accent && `var(--neon-${accent})`;
  const style = {
    ...look,
    "--st-bg": neon ? `color-mix(in srgb, ${neon} 12%, ${ground})` : ground,
    ...(neon ? { "--st-accent": neon } : {}),
  } as React.CSSProperties;
  return (
    <>
      <div
        ref={(n) => {
          setNodeRef(n);
          drag.setNodeRef(n);
        }}
        {...drag.listeners}
        role="button"
        tabIndex={0}
        aria-roledescription="side tab"
        className={`ao-st${single ? " single" : ""}${props.renaming === side.id ? " renaming" : ""}${active ? " active" : ""}${isOver ? " drop-into" : ""}${need ? " need" : ""}${drag.isDragging ? " lifted" : ""}`}
        style={style}
        data-side={side.id}
        aria-current={active ? "true" : undefined}
        aria-label={collapsed ? `${name}, ${chip.label}` : undefined}
        // A rest on the row lists its shells beside it (task 8.28); collapsed, every row does.
        onMouseEnter={(e) => {
          if ((collapsed || folder) && !dragging && props.renaming !== side.id) picker.enter(side.id, e.currentTarget);
        }}
        onMouseLeave={() => {
          tips.hide();
          picker.leave();
        }}
        // A click on the selected folder opens or closes its tabs; on another one it selects
        // that one and opens it (task 8.61).
        onClick={() => {
          // An empty folder has nothing to select; a click opens or closes it (task 8.91).
          if (empty) return void (!collapsed && props.onToggle());
          if (folder && !collapsed && (active ? true : !expanded)) props.onToggle();
          props.onSelect();
        }}
        onContextMenu={(e) => {
          if (!props.onMenu) return;
          e.preventDefault();
          props.onMenu(menuAt(e), { kind: "side", sideTabId: side.id });
        }}
        onKeyDown={(e) => {
          // Keys on a button inside the row, as the chevron, are that button's.
          if (e.target !== e.currentTarget) return;
          // Enter does what a click does; → opens a folder and ← closes it.
          if (e.key === "Enter") {
            if (empty) return void (!collapsed && props.onToggle());
            if (folder && !collapsed && (active ? true : !expanded)) props.onToggle();
            props.onSelect();
          } else if (folder && !collapsed && ((e.key === "ArrowRight" && !expanded) || (e.key === "ArrowLeft" && expanded))) {
            e.preventDefault();
            props.onToggle();
          } else if (menuKey(e) && props.onMenu) {
            e.preventDefault();
            props.onMenu(menuAt(e), { kind: "side", sideTabId: side.id });
          }
        }}
      >
        <i
          className={`ao-i${single ? " x1" : ""} ao-i-${side.icon ?? (folder ? "folder" : (side.tabs[0]?.icon ?? (side.tabs[0] && tabAgent(side.tabs[0], agents) ? "agent" : "term")))}${actClass(folder ? undefined : props.activity[side.tabs[0]?.id ?? ""])}`}
          title={collapsed ? undefined : "Double-click to change the icon"}
          onDoubleClick={(e) => {
            e.stopPropagation();
            tips.hide();
            props.onIconPick?.(side.id, pickAt(e));
          }}
        />
        {props.renaming === side.id ? (
          <RenameInput
            value={lone ? (lone.title ?? name) : (side.title ?? name)}
            label={lone ? "Tab name" : "Side tab name"}
            block
            // A one-tab row names its tab (task 8.89).
            onDone={(v) => props.onRename?.(lone?.id ?? side.id, v.trim() || null)}
            onCancel={() => props.onRenameEnd?.()}
          />
        ) : (
          <span
            className="t"
            title="Double-click to rename"
            // A name cut short shows whole in the custom tooltip, without the native one.
            onMouseEnter={(e) => (e.currentTarget.title = tips.expand(e.currentTarget, name) ? "" : "Double-click to rename")}
            onMouseLeave={tips.hide}
            onDoubleClick={(e) => {
              e.stopPropagation();
              tips.hide();
              props.onRenameStart?.(side.id);
            }}
          >
            {single && only && props.activity[only.id] === "wait" && <AskMark />}
            {name}
          </span>
        )}
        {single && only && props.subtitles[only.id] && <span className="st-sub">{props.subtitles[only.id]}</span>}
        {single && <PluginItems items={props.decorate?.row(side)} />}
        <span className="side-trail">
        {folder && (
          <button
            type="button"
            className="side-chev"
            aria-label={expanded ? "Collapse side tab" : "Expand side tab"}
            aria-expanded={expanded}
            onClick={(e) => {
              e.stopPropagation();
              props.onToggle();
            }}
          >
            <i className={`ao-i ${expanded ? "ao-i-chev" : "ao-i-chevr"}`} />
          </button>
        )}
        </span>
        {single ? (
          // The chip shows when a status is set or the row needs the person; otherwise only
          // under the mouse, so the quick pick stays one click away.
          <span className={`single-chip${chip.set || chip.need ? "" : " unset"}`}>
            <ChipButton
              chip={chip}
              why={why}
              label={`Status ${chip.label}: edit the status of ${name}`}
              onClick={props.onStatus && ((at) => props.onStatus!(side.id, lone?.id, at))}
            />
          </span>
        ) : (
        <span className="m">
          {/* One square per tab, in the tab's neon (task 8.26). Each square blinks with its tab,
              open folder or closed (tasks 8.54, 8.93). */}
          <span className="ao-strip" aria-hidden="true">
            {side.tabs.map((t) => (
              <i key={t.id} className={`ao-cell${actClass(props.activity[t.id])}`} data-cell={t.id} style={t.accent && { background: `var(--neon-${t.accent})` }} />
            ))}
          </span>
          {/* A one-tab row shows its tab's live subtitle here; a folder's tabs show theirs below (task 8.30). */}
          <span className="grow st-sub">{!folder && side.tabs[0] && props.subtitles[side.tabs[0].id]}</span>
          <PluginItems items={props.decorate?.row(side)} />
          {/* The status sits under the name, so the name has the row's width (task 8.28). */}
          <ChipButton
            chip={chip}
            why={why}
            label={`Status ${chip.label}: edit the status of ${name}`}
            onClick={props.onStatus && ((at) => props.onStatus!(side.id, undefined, at))}
          />
        </span>
        )}
      </div>
      {open && (
        <div className="ao-st-kids" style={style}>
          {side.tabs.map((t, i) => (
            <Kid key={t.id} {...props} tab={t} index={i} />
          ))}
          {empty && <div className="kid-empty small ao-dim">Empty. Drag a tab here or press +.</div>}
          {props.onNewTab && (
            <button
              type="button"
              className="kid-add"
              aria-label={`New tab in ${name}`}
              title="New tab in this folder"
              onClick={(e) => {
                e.stopPropagation();
                props.onNewTab!(side.id);
              }}
            >
              <i className="ao-i ao-i-plus" />
            </button>
          )}
        </div>
      )}
    </>
  );
}

/**
 * The sidebar: one row per side tab. A side tab with more than one tab is a folder and lists its
 * tabs under the row. Each folder starts open, and its chevron opens or closes it; switching
 * rows never closes one (D3, task 8.57).
 */
/** A tab listed under its folder. It drags as a tab of the tab bar does (task 8.70). */
function Kid(props: Parameters<typeof Row>[0] & { tab: Tab; index: number }) {
  const chordOf = useChordOf();
  const { side, tab: t, index: i, active, dragging, draggingSide, draggingTab, agents, statuses, builtins, docs, tips } = props;
  const id = dragKid(t.id);
  const drag = useDraggable({ id, disabled: props.renaming === t.id });
  const drop = useDroppable({ id, disabled: !dragging || !!draggingSide || draggingTab === t.id });
  // The dropped tab takes this one's place: below it when it comes from above in this folder.
  const from = draggingTab ? side.tabs.findIndex((x) => x.id === draggingTab) : -1;
  const line = drop.isOver ? (from >= 0 && from < i ? " drop-after" : " drop-before") : "";
  return (
    <div
      ref={(n) => {
        drag.setNodeRef(n);
        drop.setNodeRef(n);
      }}
      {...drag.listeners}
      role="button"
      tabIndex={-1}
      className={`ao-st-kid${props.renaming === t.id ? " renaming" : ""}${active && t.id === props.activeTabId ? " active" : ""}${props.shown.includes(t.id) ? " open" : ""}${drag.isDragging ? " lifted" : ""}${line}`}
      style={kidStyle(t, statuses[t.id])}
      data-kid={t.id}
      data-open={props.shown.includes(t.id) ? "true" : undefined}
      onClick={() => props.onSelectTab(t.id)}
      onContextMenu={(e) => {
        if (!props.onMenu) return;
        e.preventDefault();
        props.onMenu(menuAt(e), { kind: "tab", sideTabId: side.id, tabId: t.id });
      }}
      onKeyDown={(e) => {
        if (menuKey(e) && props.onMenu) {
          e.preventDefault();
          props.onMenu(menuAt(e), { kind: "tab", sideTabId: side.id, tabId: t.id });
        }
      }}
    >
      <KidIcon
        agent={tabAgent(t, agents)}
        icon={t.icon}
        accent={t.accent}
        act={props.activity[t.id]}
        onDoubleClick={(e) => {
          e.stopPropagation();
          props.onIconPick?.(t.id, pickAt(e));
        }}
      />
      {props.renaming === t.id ? (
        <RenameInput
          value={t.title ?? tabName(t, docs)}
          label="Tab name"
          block
          onDone={(v) => props.onRename?.(t.id, v.trim() || null)}
          onCancel={() => props.onRenameEnd?.()}
        />
      ) : (
        <span
          className="grow"
          title="Double-click to rename"
          onMouseEnter={(e) => (e.currentTarget.title = tips.expand(e.currentTarget, withSub(tabName(t, docs), props.subtitles[t.id])) ? "" : "Double-click to rename")}
          onMouseLeave={tips.hide}
          onDoubleClick={(e) => {
            e.stopPropagation();
            tips.hide();
            props.onRenameStart?.(t.id);
          }}
        >
          {props.activity[t.id] === "wait" && <AskMark />}
          <span className="kid-n">{tabName(t, docs)}</span>
          {props.subtitles[t.id] && <span className="kid-sub">{props.subtitles[t.id]}</span>}
        </span>
      )}
      <PluginItems items={props.decorate?.tab(props.side, t.id)} />
      {statuses[t.id]?.look && (
        <ChipButton
          chip={chipOf(statuses[t.id], builtins)}
          label={`Status ${chipOf(statuses[t.id], builtins).label}: edit the status of ${tabName(t, docs)}`}
          onClick={props.onStatus && ((at) => props.onStatus!(side.id, t.id, at))}
        />
      )}
      {active && <span>{tabChord(i, side.tabs.length, chordOf)}</span>}
    </div>
  );
}

/** A tab's row under its folder (task 8.51): its own status background, washed with its neon. */
function kidStyle(t: Tab, shown: Shown | undefined): React.CSSProperties {
  const ground = rowStyle(shown?.look, "st")["--st-bg"] ?? "var(--panel)";
  const bg = t.accent ? `color-mix(in srgb, var(--neon-${t.accent}) 12%, ${ground})` : ground;
  return { "--kid-bg": bg } as React.CSSProperties;
}

/** A tab's icon: the one picked, else Claude's or a terminal's; Claude's state dot stays either way. */
/** Claude's ✳ before a tab name while Claude waits for the person, as Claude Code titles it. */
export function AskMark() {
  return (
    <span className="ask-mark" aria-hidden="true">
      ✳
    </span>
  );
}

export function KidIcon({ agent, icon, accent, act, onDoubleClick }: { agent: AgentView | undefined; icon?: Icon; accent?: Neon; act?: Activity; onDoubleClick?(e: MouseEvent): void }) {
  return (
    <>
      <i
        className={`ao-i x1 ao-i-${icon ?? (agent ? "agent" : "term")}${actClass(act)}`}
        style={accent && { color: `var(--neon-${accent})` }}
        aria-label={agent && !icon ? "Claude" : undefined}
        title={onDoubleClick && "Double-click to change the icon"}
        onDoubleClick={onDoubleClick}
      />
      {agent && <span className={`ao-dot ${DOT[agent.state]}`} title={agent.state} />}
    </>
  );
}

/**
 * A split's row (add-sidebar-split-pairs D5): one cell per tab, side by side in the order of
 * the areas. A cell selects its tab, which shows the split; a one-tab row's cell drags as that
 * row (D6), and the row's grip drags the whole split between rows.
 */
function SplitRow(props: {
  tabs: readonly string[];
  anchor: string;
  lone: readonly string[];
  sideTabs: readonly SideTab[];
  activeTabId: string | undefined;
  dragging: boolean;
  agents: Agents;
  statuses: Readonly<Record<string, Shown>>;
  docs: DocMarks;
  subtitles: Readonly<Record<string, string>>;
  activity: Activities;
  collapsed: boolean;
  tips: Tips;
  onSelectTab(sideTabId: string, tabId: string): void;
  onMenu?(at: { x: number; y: number }, target: MenuTarget): void;
  /** Whether a folder lists its tabs now; a folder's tab is renamed there when it does. */
  kidsShown(sideTabId: string): boolean;
  renaming?: string;
  onRename?(id: string, title: string | null): void;
  onRenameEnd?(): void;
  onRenameStart?(id: string): void;
}) {
  const { tabs, sideTabs, activeTabId, agents, docs, tips } = props;
  const cells = tabs.flatMap((id) => {
    const side = sideTabs.find((s) => s.tabs.some((t) => t.id === id));
    const tab = side?.tabs.find((t) => t.id === id);
    if (!side || !tab) return [];
    const lone = !!loneTab(side);
    const name = lone ? sideTabName(side, docs) : `${sideTabName(side, docs)} › ${tabName(tab, docs)}`;
    return [{ side, tab, lone, name }];
  });
  const on = !!activeTabId && tabs.includes(activeTabId);
  const need = cells.some((c) => props.statuses[c.tab.id]?.waiting || tabAgent(c.tab, agents)?.state === "waiting" || tabRequest(c.tab, docs));
  const drag = useDraggable({ id: dragSplit(props.anchor), disabled: !props.lone.length });
  const names = cells.map((c) => c.name);
  return (
    <div
      ref={drag.setNodeRef}
      className={`side-split${on ? " on" : ""}${need ? " need" : ""}${drag.isDragging ? " lifted" : ""}`}
      data-split={tabs.join(" ")}
      role="group"
      aria-label={`Split: ${names.join(", ")}`}
      onMouseEnter={(e) => props.collapsed && !props.dragging && tips.beside(e.currentTarget, "Split", names)}
      onMouseLeave={tips.hide}
    >
      {!props.collapsed && props.lone.length > 0 && (
        <span className="split-grip" aria-label="Move split" title="Drag to move the split" {...drag.listeners}>
          <i className="ao-i ao-i-drag" aria-hidden="true" />
        </span>
      )}
      {cells.map((c) => (
        <SplitCell key={c.tab.id} {...props} cell={c} active={c.tab.id === activeTabId} />
      ))}
    </div>
  );
}

function SplitCell(props: Parameters<typeof SplitRow>[0] & { cell: { side: SideTab; tab: Tab; lone: boolean; name: string }; active: boolean }) {
  const { cell, agents, tips } = props;
  const { side, tab, lone, name } = cell;
  // A one-tab row is drawn only as its cell, so the cell renames it; a folder's tab renames in
  // its folder, unless the folder hides its tabs.
  const renameId = lone ? side.id : tab.id;
  const editing = props.renaming === renameId && (lone || !props.kidsShown(side.id));
  // A one-tab row's cell is that row: it drags out of the split as the row (D6). Other cells
  // keep an id of their own, so the folder's row keeps `side:<folder>`.
  const drag = useDraggable({ id: lone ? dragSide(side.id) : `cell:${tab.id}`, disabled: !lone || editing });
  const target: MenuTarget = lone ? { kind: "side", sideTabId: side.id } : { kind: "tab", sideTabId: side.id, tabId: tab.id };
  const waiting = props.statuses[tab.id]?.waiting || tabAgent(tab, agents)?.state === "waiting" || tabRequest(tab, props.docs);
  const accent = tab.accent ?? (lone ? side.accent : undefined);
  const icon = lone ? (side.icon ?? tab.icon) : tab.icon;
  return (
    <div
      ref={drag.setNodeRef}
      {...(lone ? drag.listeners : {})}
      role="button"
      tabIndex={0}
      className={`split-cell${props.active ? " active" : ""}${waiting ? " need" : ""}${drag.isDragging ? " lifted" : ""}`}
      style={accent && ({ "--st-accent": `var(--neon-${accent})` } as React.CSSProperties)}
      data-cell-tab={tab.id}
      data-cell-side={side.id}
      aria-current={props.active ? "true" : undefined}
      aria-label={name}
      onClick={() => props.onSelectTab(side.id, tab.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter") props.onSelectTab(side.id, tab.id);
        else if (menuKey(e) && props.onMenu) {
          e.preventDefault();
          props.onMenu(menuAt(e), target);
        }
      }}
      onContextMenu={(e) => {
        if (!props.onMenu) return;
        e.preventDefault();
        props.onMenu(menuAt(e), target);
      }}
      // A cell too narrow for its name shows it in the tip; a cut name shows whole (D5).
      onMouseEnter={(e) => {
        if (props.collapsed || props.dragging) return;
        const n = e.currentTarget.querySelector<HTMLElement>(".split-n");
        if (!n || n.offsetWidth === 0) tips.beside(e.currentTarget, name, props.subtitles[tab.id] ? [props.subtitles[tab.id]!] : undefined);
        else tips.expand(n, name);
      }}
      onMouseLeave={tips.hide}
    >
      <KidIcon agent={tabAgent(tab, agents)} icon={icon} accent={accent} act={props.activity[tab.id]} />
      {editing ? (
        <RenameInput
          value={tab.title ?? (lone ? sideTabName(side, props.docs) : tabName(tab, props.docs))}
          label="Tab name"
          onDone={(v) => props.onRename?.(tab.id, v.trim() || null)}
          onCancel={() => props.onRenameEnd?.()}
        />
      ) : (
        !props.collapsed && (
          <span
            className="split-n"
            onDoubleClick={(e) => {
              e.stopPropagation();
              tips.hide();
              props.onRenameStart?.(renameId);
            }}
          >
            {props.activity[tab.id] === "wait" && <AskMark />}
            {name}
          </span>
        )
      )}
    </div>
  );
}

export function SideTabList({
  sideTabs,
  activeId,
  activeTabId,
  onSelect,
  onSelectTab,
  onNew,
  onNewText,
  onNewFolder,
  newExtra,
  onNewTab,
  dragging,
  draggingSide,
  draggingTab,
  open = [],
  splits = [],
  reveal,
  agents = {},
  statuses = {},
  builtins = {},
  sort = "manual",
  docs = {},
  subtitles = {},
  activity = {},
  onMenu,
  renaming,
  onRename,
  onRenameEnd,
  onRenameStart,
  onStatus,
  onIconPick,
  collapsed = false,
  decorate,
}: SideTabListProps) {
  const newChord = useChord("new_tab");
  const sideFirst = useChord("side_1");
  const sideLast = useChord("side_9");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (reveal) setExpanded((e) => (e[reveal.id] === false ? { ...e, [reveal.id]: true } : e));
  }, [reveal]);
  const tips = useTip();
  const picker = usePicker();
  const { hide } = tips;
  const { close } = picker;
  const hideAll = () => {
    hide();
    close();
  };
  // A drag, a rename, a scroll or a width change moves the rows from under the tooltip.
  useEffect(hideAll, [dragging, renaming, collapsed, sideTabs.length]);
  const picked = picker.at && sideTabs.find((s) => s.id === picker.at!.sideId);
  // Open marks show only while two tabs or more share the window.
  const shown = open.length > 1 ? open : [];
  // A dragged row also moves between rows, in hand-sorted order only (task 8.72).
  const reorder = dragging && !!draggingSide && sort === "manual";
  const at = draggingSide ? sideTabs.findIndex((x) => x.id === draggingSide) : -1;
  // The gaps just above and below the dragged row would leave it where it is.
  const still = (i: number) => at >= 0 && (i === at || i === at + 1);
  const gapOn = dragging && (draggingSide ? reorder : sort === "manual");
  return (
    <nav className={`ao-side${collapsed ? " collapsed" : ""}${shown.length ? " split" : ""}${dragging ? " dragging" : ""}${reorder ? " reorder" : ""}`} aria-label="Side tabs">
      <div className="side-list" onScroll={hideAll}>
        {drawnRows(sideTabs, splits).map((r) =>
          r.kind === "split" ? (
            <div key={`split:${r.tabs.join(" ")}`} className={`side-item split-item${r.tabs.includes(activeTabId ?? "") ? " active open" : ""}`}>
              <Gap index={r.index} dragging={gapOn} skip={still(r.index)} />
              <SplitRow
                tabs={r.tabs}
                anchor={r.anchor}
                lone={r.lone}
                sideTabs={sideTabs}
                activeTabId={activeTabId}
                dragging={dragging}
                agents={agents}
                statuses={statuses}
                docs={docs}
                subtitles={subtitles}
                activity={activity}
                collapsed={collapsed}
                tips={tips}
                onSelectTab={onSelectTab}
                onMenu={onMenu}
                kidsShown={(id) => !collapsed && (expanded[id] ?? true)}
                renaming={renaming}
                onRename={onRename}
                onRenameEnd={onRenameEnd}
                onRenameStart={onRenameStart}
              />
            </div>
          ) : (
          (({ side: s, index: i }) => (
          <div
            key={s.id}
            className={`side-item${s.id === activeId ? " active" : ""}${shown.some((t) => s.tabs.some((x) => x.id === t)) ? " open" : ""}`}
            data-open={shown.some((t) => s.tabs.some((x) => x.id === t)) ? "true" : undefined}
          >
            <Gap index={i} dragging={gapOn} skip={still(i)} />
            <Row
              side={s}
              index={i}
              active={s.id === activeId}
              expanded={expanded[s.id] ?? true}
              activeTabId={activeTabId}
              shown={shown}
              dragging={dragging}
              draggingSide={draggingSide}
              draggingTab={draggingTab}
              agents={agents}
              statuses={statuses}
              builtins={builtins}
              docs={docs}
              subtitles={subtitles}
              activity={activity}
              onSelect={() => onSelect(s.id)}
              onSelectTab={(t) => onSelectTab(s.id, t)}
              onNewTab={onNewTab}
              onToggle={() => setExpanded((m) => ({ ...m, [s.id]: !(m[s.id] ?? true) }))}
              onMenu={onMenu}
              renaming={renaming}
              onRename={onRename}
              onRenameEnd={onRenameEnd}
              onRenameStart={onRenameStart}
              onStatus={onStatus}
              onIconPick={onIconPick}
              collapsed={collapsed}
              tips={tips}
              picker={picker}
              decorate={decorate}
            />
          </div>
          ))(r)
          ),
        )}
        <Gap index={sideTabs.length} dragging={gapOn} skip={still(sideTabs.length)} />
        <Gap index={sideTabs.length} dragging={dragging && !draggingSide} end />
        {/* The empty space under the last row: hovering it shows a + that adds a terminal at the
            selected row's level (task 8.79). */}
        {!dragging && (
          <div
            className="side-fill"
            onDoubleClick={onNew}
            onContextMenu={(e) => {
              if (!onMenu) return;
              e.preventDefault();
              onMenu(menuAt(e), { kind: "list" });
            }}
          >
            <button type="button" className="side-add" aria-label="New terminal" title={withChord("New terminal", newChord)} onClick={onNew}>
              <i className="ao-i ao-i-plus" />
            </button>
            {onNewText && (
              <NewMenu onNew={onNew} onNewText={() => onNewText()} onNewFolder={onNewFolder} hints={[newChord ?? ""]} textTitle="A new side tab with an untitled text" className="side-add more" label="Choose side tab kind" extra={newExtra} />
            )}
          </div>
        )}
      </div>
      <div className="side-foot small ao-dim">
        {sideFirst && sideLast && (
          <>
            <span className="ao-key">{sideFirst}</span>–<span className="ao-key">{sideLast}</span> switch side tab
          </>
        )}
      </div>
      <Tip tip={tips.tip} />
      {picker.at && picked && !dragging && (
        <ShellPicker at={picker.at} label={`Shells in ${sideTabName(picked, docs)}`} onEnter={picker.keep} onLeave={picker.leave}>
          <div className="px-pick-head">
            <span className="px-tip-name">{sideTabName(picked, docs)}</span>
            {/* A renamed folder still shows its animal, so it can be told apart (task 8.62). */}
            {picked.title && isFolder(picked) && picked.name && <span className="px-tip-alias">{picked.name}</span>}
            <span className="px-tip-status">{chipOf(statuses[picked.id], builtins).label}</span>
            {/* What a waiting agent in the row waits on (add-claude-insights 2.3). */}
            {(() => {
              const why = picked.tabs.map((t) => tabAgent(t, agents)).find((a) => a?.state === "waiting")?.reason;
              return why ? <span className="px-tip-sub px-tip-why">{why}</span> : null;
            })()}
          </div>
          {picked.tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`px-pick-item${picked.id === activeId && t.id === activeTabId ? " active" : ""}`}
              data-pick={t.id}
              onClick={() => {
                close();
                onSelectTab(picked.id, t.id);
              }}
            >
              <KidIcon agent={tabAgent(t, agents)} icon={t.icon} accent={t.accent} act={activity[t.id]} />
              <span className="grow px-pick-text">
                <span className="px-pick-name">{tabName(t, docs)}</span>
                {subtitles[t.id] && <span className="px-pick-sub">{subtitles[t.id]}</span>}
              </span>
              {statuses[t.id]?.look && <StatusChip chip={chipOf(statuses[t.id], builtins)} />}
            </button>
          ))}
        </ShellPicker>
      )}
    </nav>
  );
}
