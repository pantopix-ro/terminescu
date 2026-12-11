export { colors, type ColorToken } from "./generated/colors";
export { ChordContext, defaultChord, useChord, useChordOf, withChord, type ChordOf } from "./chords";
export { ANSI_SLOTS, terminalBehaviour, terminalFont, terminalFontOptions, xtermTheme, schemeTheme, isLight, LIGHT_TINT, type TerminalBehaviourSettings, type TerminalFont } from "./xterm-theme";
export { PasteDialog, type PasteDialogProps } from "./PasteDialog";
export { pasteRisk } from "./paste";
export { ContextPanel, HOVER_MS, type ContextMode, type ContextPanelProps, type PanelPart } from "./ContextPanel";
export { focusPane, paneEvent } from "./pane-registry";
export { Palette, type PaletteItem, type PaletteProps } from "./Palette";
export { FileFinder, type FileFinderProps } from "./FileFinder";
export { FindAllSheet, type FindAllSheetProps } from "./FindAllSheet";
export { type FindHit } from "./find-all";
export { MAX_SHOWN, rankFiles } from "./files";
export { findPaths, type FoundPath } from "./paths";
export { linkActions, type LinkKind, type TerminalLink } from "./links";
export {
  DROP_END,
  dragKid,
  tabOfDrag,
  dragSide,
  dropGap,
  dropInto,
  KidIcon,
  SideTabList,
  sideTabName,
  isFolder,
  loneTab,
  tabChord,
  tabDirty,
  tabName,
  tabRequest,
  type DocMarks,
  type SideTabListProps,
  type Decorate,
  type MenuTarget,
} from "./SideTabList";
export { ContextMenu, type ContextMenuProps, type MenuEntry } from "./ContextMenu";
export { ICON_LABELS, IconPicker, type IconPickerProps } from "./IconPicker";
export { QuickStatus, type QuickStatusProps } from "./QuickStatus";
export { ShellPicker, usePicker, type PickAt } from "./ShellPicker";
export { Tip, useTip, type TipAt } from "./Tip";
export { dragSizes, PaneSlot, SplitView, type SplitViewProps } from "./SplitView";
export { TabBar, type TabBarProps } from "./TabBar";
export { PluginItems } from "./PluginItems";
export {
  editorTheme,
  plainEditor,
  SYNC_MS,
  TextPane,
  textPane,
  type EditorConfig,
  type MountedEditor,
  type MountEditor,
  type TextHandle,
  type TextHost,
  type TextPaneProps,
} from "./TextPane";
export { eolOf, exactState, separatorOf, textOf, type Eol } from "./text";
export { varOptions, varRefs, type VarInfo } from "./varchips";
export { clearTerminal, finderOf, selectAllIn, promptAction, REVEAL_ROWS_EVENT, TerminalPane, terminalSelection, type FindOptions, type FindResults, type TerminalPaneProps } from "./TerminalPane";
export { SearchBar, type SearchBarHandle, type SearchBarProps } from "./SearchBar";
export { AskDialog, type AskDialogProps } from "./AskDialog";
export { NewMenu, type NewMenuItem } from "./NewMenu";
export { ExtractDialog, type ExtractDialogProps } from "./ExtractDialog";
export { MergeDialog, type MergeDialogProps } from "./MergeDialog";
export { WEBGL_LIMIT, webglBudget } from "./webgl-budget";
export { actClass, paneActivity, tabActivities, tabActivity, type Activities, type Activity } from "./activity";
export { DOT, tabAgent, type Agents } from "./agents";
export { DOCK_CENTER, dockBox, dockZone, type Box } from "./dock";
export { MAX_PATH, paneName, paneSubtitle, shortPath, subtitlePane, tabSubtitles, withLiveNames, type Labels, type LiveTab } from "./subtitles";
export { anchor, quoteOf, QUOTE_CONTEXT, type Quote } from "./anchor";
export { EXTRACTION_RULES, insertText, parseTtl, suggestName, timeAgo, timeLeft, ttlText } from "./names";
export { PromptLibrary, type PromptLibraryProps } from "./PromptLibrary";
export { InsertDialog, type InsertDialogProps } from "./InsertDialog";
export { SavePromptForm, type SavePromptFormProps } from "./SavePromptForm";
export { detectVariables, templatize, type Found } from "./detect";
export { EXTRACT_EVENT, INSERT_EVENT, PIN_EVENT, type InsertDetail } from "./events";
export { pasteBytes, renderPins, renderPrompt, shellPaths, typeable, type Rendered } from "./insert";
export { StatusChip } from "./StatusChip";
export { StatusEditor, type StatusEditorProps } from "./StatusEditor";
export { StatusesSection, type StatusesSectionProps } from "./StatusSettings";
export { AboutSheet, FeedbackSheet, FirstRunSheet, LicensesSheet, PrivacySheet, UninstallSheet } from "./AppSheets";
export { NOT_AFFILIATED, PRIVACY_POINTS } from "./privacy";
export { SETTINGS_SECTIONS, SettingsSheet, type SettingsSection, type SettingsSheetProps } from "./SettingsSheet";
export { Swatches } from "./Swatches";
export { BUILTIN_LOOKS, builtinLook, chipOf, chipStyle, rowStyle, SORTS, sortSideTabs, type Builtins, type Chip, type SortMode } from "./status";
export { attentionCounts, StatusLine, type StatusLineProps } from "./StatusLine";
export { playChime } from "./chime";
export { CommandsSection, TARGET_LABEL, launcherUp, type CommandDraft, type CommandsSectionProps } from "./CommandsSection";
export { nextStop, tabStops, topModal, trapModalFocus } from "./modal";
export { composeView, dockSplit, drawnRows, fitSplits, folderLines, hideRow, leaveSplit, MAX_SPLIT, pruneSplits, putSplit, readSplits, replaceRow, rowsOf, savedTabs, screenOf, showBeside, splitIndex, unsplit, viewSplitId, type Drawn, type SavedSplits, type Splits, type View } from "./view";
export { DELETED_NOTE, DiffPane, diffNote, type DiffBase, type DiffNotes, type DiffPaneProps } from "./DiffPane";
export { diffTheme, middleChange, sideBySide, unified, type DiffLive } from "./diff-merge";
export { DIFF_MODE_EVENT, DIFF_MODE_KEY, loadDiffMode, onDiffMode, parseDiffMode, saveDiffMode, toggledDiffMode, type DiffMode } from "./diff-mode";
