// Right panel tab management: an ordered list of open tabs + the active one; with every tab closed
// the active item is null (start page). Split out of the panel component because page components
// need openRightTab too, and a separate module avoids a circular dependency.
// The tab list and recently-closed live in the store (rightTabs / rightRecentClosed): operations
// write fresh references and field subscriptions notify, so no _v bump is needed.
import { useAppStore, setBump, type AppStore } from "../../../store";

// Icon names come from the ui/icons registry; labels hold i18n keys resolved via t() at render,
// because module constants are not recomputed on a language switch and a resolved string here
// would freeze the initial locale.
interface TabMeta {
  label: string;
  icon: string;
}

export const TAB_META: Record<string, TabMeta> = {
  subagent: { label: "right.tabSubagent", icon: "agents" },
  gitdiff: { label: "Git Diff", icon: "branch" },
  bgcmd: { label: "right.tabBgcmd", icon: "term" },
  file: { label: "right.tabFile", icon: "folderOpen" },
  rundiff: { label: "right.tabRunDiff", icon: "pencil" },
  terminal: { label: "right.tabTerminal", icon: "termBox" },
  browser: { label: "right.tabBrowser", icon: "globe" },
  hub: { label: "right.hubTitle", icon: "agents" },
  btw: { label: "right.tabBtw", icon: "comment" },
  submsg: { label: "right.tabSubmsg", icon: "comment" },
};

// Terminal tabs are one panel tab each (`terminal:<id>`), so several terminals sit side by
// side in the tab head instead of nesting a second tab strip inside one "Terminal" tab.
const TERMINAL_PREFIX = "terminal:";
export const isTerminalTab = (name: string): boolean => name.startsWith(TERMINAL_PREFIX);
export const terminalTabId = (name: string): string => name.slice(TERMINAL_PREFIX.length);
export const tabKind = (name: string): string => (isTerminalTab(name) ? "terminal" : name);
export const tabMeta = (name: string): TabMeta | undefined => TAB_META[tabKind(name)];
let terminalSeq = (() => {
  try {
    return Number(localStorage.getItem("omp-terminal-seq")) || 0;
  } catch {
    return 0;
  }
})();
/** Fresh terminal tab name; ids are never reused so a reopened tab cannot attach to an old PTY.
 *  The counter is persisted: shared tab names survive reloads, so a fresh sequence would
 *  collide with a restored `terminal:1`. */
export function newTerminalTabName(): string {
  terminalSeq += 1;
  try {
    localStorage.setItem("omp-terminal-seq", String(terminalSeq));
  } catch {}
  return TERMINAL_PREFIX + terminalSeq;
}

/** Stable tab label number: the id carries it, so a tab keeps its title across sessions. */
export const terminalTabNumber = (name: string): number => Number(terminalTabId(name)) || 1;

// Tabs the user cannot open or close by hand: the "hub" tab appears only while the
// middle-card Agent Hub is open (openHub injects it, closeHub removes it). The add menu
// hides them; tab close affordances (× / middle click) are disabled for them.
export const AUTO_TABS: ReadonlySet<string> = new Set(["hub"]);

// Status tab reached from the composer's background-task counter only: neither the add
// menu nor the empty-state launcher offers an entry (no empty page opened by hand). It is
// still a regular tab once opened — the composer pill registers it via openRightTab, so it
// shows up in the tab head like any other.
export const COMPOSER_ONLY_TABS: ReadonlySet<string> = new Set(["bgcmd"]);

// Tabs opened by a page context instead of the add menu: the commit-diff viewer
// appears when a file row in the Git page is clicked, the subagent transcript when the
// detail sheet's avatar is clicked. Still closable; hidden from the add menu because a
// bare tab with no target renders nothing.
export const CONTEXT_TABS: Record<string, true> = { rundiff: true, submsg: true };

// Tab close hooks: registered by pages with host-side resources (e.g. the terminal PTY);
// invoked to destroy them before the tab closes. Registered under the base kind and called
// with the full name so one hook serves every terminal tab instance.
const tabCloseHooks: Record<string, (name: string) => void> = {};
export function registerTabCloseHook(name: string, fn: (name: string) => void): void {
  tabCloseHooks[name] = fn;
}
const RECENT_MAX = 5;

export function openRightTab(name: string): void {
  if (name === "sessiontree") return;
  useAppStore.setState((st) => ({
    rightTabs: st.rightTabs.includes(name) ? st.rightTabs : [...st.rightTabs, name],
    rightRecentClosed: st.rightRecentClosed.some((x) => x.name === name)
      ? st.rightRecentClosed.filter((x) => x.name !== name)
      : st.rightRecentClosed,
    rightTab: name,
  }));
}

/** Expand the right panel, optionally opening/activating tab `name` first. Single owner of
 * the cross-module expand invariants: expanding yields the process card out of the way
 * (todoCollapsed: true) and clears stale detail selections (selectedFile/selectedSubagent).
 * `patch` carries caller-specific fields (fileView / selectedSubagent / fileDiffCache ...)
 * on top; passing a `name` registers the tab in the tab list via openRightTab, while callers
 * that must only switch the active tab (composer status tabs) pass rightTab via patch. */
export function expandRightPanel(name: string | null, patch?: Partial<AppStore>): void {
  if (name) openRightTab(name);
  setBump({ rightCollapsed: false, todoCollapsed: true, selectedFile: null, selectedSubagent: null, ...patch });
}

/** Tab toggle shared by the bottom-bar button and the shortcut (Mod+Alt+B): open and current →
 * collapse the right panel; otherwise switch to that tab and expand */
export function toggleRightTab(name: string): void {
  const st = useAppStore.getState();
  if (!st.rightCollapsed && st.rightTab === name) {
    setBump({ rightCollapsed: true });
  } else {
    expandRightPanel(name);
  }
}

export function closeRightTab(name: string): void {
  const st = useAppStore.getState();
  const i = st.rightTabs.indexOf(name);
  if (i < 0) return;
  tabCloseHooks[tabKind(name)]?.(name); // destroy the page's host resources (PTY etc.) before removing from the list
  const tabs = st.rightTabs.slice();
  tabs.splice(i, 1);
  const recent = st.rightRecentClosed.filter((x) => x.name !== name);
  recent.unshift({ name, at: Date.now() });
  if (recent.length > RECENT_MAX) recent.length = RECENT_MAX;
  useAppStore.setState({
    rightTabs: tabs,
    rightRecentClosed: recent,
    rightTab: st.rightTab === name ? tabs[Math.min(i, tabs.length - 1)] ?? null : st.rightTab,
    // Closing the last tab collapses the whole panel; every reopen path re-expands it
    ...(tabs.length === 0 ? { rightCollapsed: true } : {}),
  });
}

// Reopen goes through openRightTab, which drops the entry from the recent list
export function reopenRightTab(name: string): void {
  openRightTab(name);
}

// Move `name` before `before`; a null `before` means move to the end
export function moveRightTab(name: string, before: string | null): void {
  const tabs = useAppStore.getState().rightTabs;
  const from = tabs.indexOf(name);
  if (from < 0 || name === before) return;
  const next = tabs.slice();
  next.splice(from, 1);
  const to = before ? next.indexOf(before) : next.length;
  next.splice(to < 0 ? next.length : to, 0, name);
  useAppStore.setState({ rightTabs: next }); // fresh-reference write: components reading rightTabs re-render via field subscription
}
