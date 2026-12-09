// Shared message-stream renderers: ellipsis truncation / file chips / inline code / external link
// text / fade mask / expand-body timing / inline diff expand body / right-panel actions.
// Pure path helpers (splitPath/uniqueFiles) are re-exported from ./util.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";
import type { ChatItem, SessionItem, ToolItem } from "../../types/session";
import { useAppStore } from "../../store/index";
import { patchSessionItem } from "../../store/session";
import { invoke } from "../../store/ws";
import { migrateGroupExpand } from "../../store/groupExpand";
import { uniqueFiles, splitPath, stripReadSelector, readSelectorRange, IMAGE_EXTS } from "./util";
import { openImageFileView } from "../main/right/FilePage";
import { MOD, modDown } from "../../platform";
import Icon from "../../Icon";
import { fileTypeIcon } from "../../../ui/icons";
import { langOfPath } from "../../lib/highlighter";
import { CodeTokens, useCodeTokens } from "../../lib/CodeTokens";
import { expandRightPanel } from "../main/right/tabs";
import LightweightDiff from "../diff/LightweightDiff";
import { t } from "../../i18n";

export { uniqueFiles, splitPath };

/** setTimeout handle (DOM and Node environments return different types; unified alias) */
type TimerHandle = ReturnType<typeof setTimeout>;

// ---------- Item-level write channel (zustand migration: copy-replace + _v bump, replacing the old "mutate + notify") ----------

/** Reference search through a session's entries, piercing loop groups: a row inside a folded
 *  process block is not a top-level entry, so a flat `items.includes` misses it. */
function containsEntry(list: SessionItem[], target: unknown): boolean {
  return list.some((it) => it === target || (it.role === "loop" && !!it.items && containsEntry(it.items, target)));
}

/** Copy-replace the item holding the `item` reference (piercing loop groups): the item-level
 *  write channel for toggles such as expand/collapse. The `it` handed to the patch callback is a
 *  copy of the same shape, so read the current value and invert it. */
export function patchActiveItem<T extends object>(item: T, patch: (it: T) => void): void {
  const st = useAppStore.getState();
  const active = st.activePath ? st.openSessions.get(st.activePath) : undefined;
  // The row may belong to a session other than the active one: the right sidebar renders a child
  // transcript read-only while the user keeps working elsewhere. Match by reference, then fall
  // back to wherever the item actually lives.
  const owner = active && containsEntry(active.items, item)
    ? active
    : [...st.openSessions.values()].find((o) => containsEntry(o.items, item)) ?? active;
  if (!owner) return;
  // Reference matching is naturally unique, so the copy is routed through unknown and handed
  // back to the same-shape callback
  patchSessionItem(owner.sessionId, (it) => it === item, (it) => {
    patch(it as unknown as T);
    migrateGroupExpand(item as unknown as ToolItem, it as unknown as ToolItem);
  });
}

/** Copy-replace for a sub-item inside a tool merged group (item.group): that group is a view
 *  grouping built by renderItems, while the real entries stay flat in s.items / loop.items. A
 *  match covers both the flat entry and one hanging under item.group, and the group head's expand
 *  state migrates in the groupExpand WeakMap. */
export function patchGroupSub(sub: ToolItem, patch: (it: ToolItem) => void): void {
  useAppStore.setState((st) => {
    const path = st.activePath;
    const s = path ? st.openSessions.get(path) : undefined;
    if (!path || !s) return {};
    const walk = (list: ChatItem[]): ChatItem[] | null => {
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (it === sub) {
          const next = list.slice();
          const copy = { ...sub };
          patch(copy);
          migrateGroupExpand(sub, copy);
          next[i] = copy;
          return next;
        }
        if (it.role === "tool" && Array.isArray(it.group) && it.group.includes(sub)) {
          const next = list.slice();
          const group = (it.group as ToolItem[]).slice();
          const copy = { ...sub };
          patch(copy);
          migrateGroupExpand(sub, copy);
          group[group.indexOf(sub)] = copy;
          next[i] = { ...it, group };
          return next;
        }
        if (it.role === "loop" && it.items) {
          const inner = walk(it.items);
          if (inner) {
            const next = list.slice();
            next[i] = { ...it, items: inner };
            return next;
          }
        }
      }
      return null;
    };
    const items = walk(s.items);
    if (!items) return {};
    return { openSessions: new Map(st.openSessions).set(path, { ...s, items }) };
  });
}

// ---------- Unified placeholder while a tool result is pending (spinner only) ----------
// The criterion is fixed to item.running (tool frame arrived, tool_update not yet). Rows must not
// infer running state from missing content — that may mean "not yet arrived" or "never present"
// (directory reads, empty results); only running distinguishes them (same-root lesson as BUG-016)
export function Spin() {
  return (
    <span className="flex-none inline-flex items-center text-dim text-ui-base" role="status">
      <Icon name="spinRing" size={15} className="pend-ico" />
    </span>
  );
}

// ---------- Ellipsis truncation (e-wrap: text segment e-tx + ellipsis segment e-dot) ----------
// 3px gap between "..." and the preceding text: native text-overflow:ellipsis cannot do this.
// The ellipsis segment only shows when the text segment is clipped; a shared ResizeObserver
// recomputes on container resize / UI zoom.
const eObs = new ResizeObserver((list) => {
  for (const e of list) syncDot(e.target as HTMLElement);
});
function syncDot(tx: HTMLElement) {
  const dot = tx.nextElementSibling;
  if (!dot || !dot.classList.contains("e-dot")) return;
  (dot as HTMLElement).style.display = tx.scrollWidth > tx.clientWidth + 1 ? "" : "none";
}
export function Ellip({ className = "", title, children }: { className?: string; title?: string; children?: ReactNode }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    const tx = ref.current;
    if (!tx) return;
    eObs.observe(tx);
    requestAnimationFrame(() => syncDot(tx));
    return () => eObs.unobserve(tx);
  });
  return (
    <span className={(className + " e-wrap").trim()} title={title}>
      <span className="e-tx" ref={ref}>{children}</span>
      <span className="e-dot" style={{ display: "none" }}>…</span>
    </span>
  );
}

// ---------- File chip (f-ic: file type icon + file name; the name is clickable when onNameClick is set) ----------
// fileTypeIcon (picks a vscode-icons color icon by extension/file name) lives in ui/icons.js
export function FileChip({ path, nameClass, onNameClick }: { path: string; nameClass?: string; onNameClick?: (e: ReactMouseEvent) => void }) {
  const cleanPath = stripReadSelector(path);
  const { name } = splitPath(cleanPath);
  return (
    <span className="f-ic" title={cleanPath}>
      <Icon name={fileTypeIcon(name || cleanPath)} />
      <span
        className={(nameClass || "") + (onNameClick ? " lnk" : "")}
        onClick={onNameClick ? (e) => { e.stopPropagation(); onNameClick(e); } : undefined}
      >
        {name || cleanPath}
      </span>
    </span>
  );
}

// ---------- Inline code (renders `code` segments in text as <code>) ----------
export function InlineCode({ text }: { text?: string }) {
  return String(text || "")
    .split(/(`[^`]+`)/)
    .map((p, i) =>
      p.length > 2 && p.startsWith("`") && p.endsWith("`") ? <code key={i}>{p.slice(1, -1)}</code> : p || null,
    );
}

// ---------- External link text (URL segments in result output become links; left click opens the built-in browser, ⌘/Ctrl+click the system one) ----------
const LINK_RE = /https?:\/\/[^\s<>"'，、。；：！？]+/u;
const TRAIL_PUNCT_RE = /[.,;:!?，、。；：！？)\]}〉》」』】'"”’]+$/u;
export async function openExternal(url: string) {
  try {
    if (invoke) await invoke("plugin:opener|open_url", { url });
    else window.open(url, "_blank", "noopener");
  } catch (err) {
    useAppStore.getState().toast(t("chat.openLinkFailed", { error: String(err) }));
  }
}
/** Open a link in the right-panel built-in browser (manual iframe view). The panel may be
 *  showing the Agent mirror: switching to manual is part of the contract so the target is
 *  visible. The URL rides a one-shot store field — the view owns its navigation stack. */
export function openInBrowser(url: string) {
  useAppStore.setState({ browserMode: "manual", browserManualUrl: url });
  expandRightPanel("browser");
}
export function LinkedText({ text }: { text?: string }) {
  const out: ReactNode[] = [];
  let rest = String(text || "");
  let k = 0;
  for (;;) {
    const m = rest.match(LINK_RE);
    if (!m) break;
    if (m.index) out.push(rest.slice(0, m.index)); // index always exists (match is non-global); no prefix segment when it is 0
    const url = m[0].replace(TRAIL_PUNCT_RE, ""); // trailing dangling punctuation stays in the text
    out.push(
      <a
        key={k++}
        className="cursor-pointer text-blue no-underline hover:underline"
        title={t("chat.openInBrowser", { mod: MOD })}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation(); // do not bubble to the row-level expand/collapse click
          if (modDown(e)) void openExternal(url);
          else openInBrowser(url);
        }}
      >
        {url}
      </a>,
    );
    rest = rest.slice((m.index ?? 0) + m[0].length);
  }
  if (rest) out.push(rest);
  return out;
}

// ---------- Fade mask (adds .no-fade when scrolled to the bottom or the content fits one screen) ----------
export function FadeBox({ className, as = "div", children, html, liftRef }: { className?: string; as?: "div" | "pre"; children?: ReactNode; html?: string; liftRef?: (el: HTMLElement | null) => void }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // "no-fade" lifts the bottom fade at the bottom/fit (existing contract); "no-fade-top"
    // lets double-fade surfaces (pinned user bubble) drop the top fade while at the top.
    const sync = () => {
      el.classList.toggle("no-fade", el.scrollTop + el.clientHeight >= el.scrollHeight - 1);
      el.classList.toggle("no-fade-top", el.scrollTop <= 1);
    };
    el.addEventListener("scroll", sync, { passive: true });
    requestAnimationFrame(sync);
    return () => el.removeEventListener("scroll", sync);
  });
  // Dynamic tag narrowing: `as` only takes "div" (default) / "pre" (CmdCard output body);
  // branching the render + callback ref keeps both concrete tags' ref types
  // liftRef (from useLift) is merged in so the collapse can measure/animate this element's height
  const refCb = (el: HTMLElement | null) => { ref.current = el; liftRef?.(el); };
  if (as === "pre") {
    return html !== undefined
      ? <pre className={className} ref={refCb} dangerouslySetInnerHTML={{ __html: html }} />
      : <pre className={className} ref={refCb}>{children}</pre>;
  }
  return html !== undefined
    ? <div className={className} ref={refCb} dangerouslySetInnerHTML={{ __html: html }} />
    : <div className={className} ref={refCb}>{children}</div>;
}

// Inline details clip without owning a scrollport. One toggle expands every capped section in
// the card; direct children are the measurement boundaries supplied by their existing CSS caps.
export function DetailCard({ className, children, liftRef }: { className: string; children?: ReactNode; liftRef?: (el: HTMLElement | null) => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);
  const wasExpanded = useRef(false);
  const measure = useCallback(() => {
    const root = ref.current;
    if (!root || expanded) return;
    const sections = Array.from(root.children).filter((el): el is HTMLElement => el instanceof HTMLElement && !el.classList.contains("cmd-card-foot"));
    setTruncated(sections.some((el) => el.scrollHeight > el.clientHeight + 1));
  }, [expanded]);
  // Streaming updates can grow scrollHeight while the capped clientHeight stays fixed.
  useLayoutEffect(measure);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    for (const child of Array.from(root.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [measure]);
  useLayoutEffect(() => {
    const root = ref.current;
    if (wasExpanded.current && !expanded && root) (root.previousElementSibling || root).scrollIntoView({ block: "nearest" });
    wasExpanded.current = expanded;
  }, [expanded]);
  return (
    <div ref={(el) => { ref.current = el; liftRef?.(el); }} className={`${className} detail-card${expanded ? " detail-expanded" : ""}`}>
      {children}
      {(truncated || expanded) && (
        <div className="cmd-card-foot">
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
            {expanded ? t("chat.detailCollapse") : t("chat.detailExpand")}
            <Icon name={expanded ? "chevronUp" : "chevronDown"} size={12} />
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- Expand-body timing ----------
// The expand body plays its .drop entrance animation on mount — React reuses nodes, so streaming
// redraws do not replay it (switching sessions remounts and replays once, an accepted difference).
// Collapsing drives the body's real height to 0 (pinned height -> 0 + fade + bottom margin), so
// the messages below ride up in sync with the retracting body instead of waiting for the unmount
// and jumping (a clip-path lift only hid the overflow, leaving a blank gap). The data is committed
// and the node unmounted only after 210ms (310ms for loop groups, whose .lp-kids grid-row
// transition still animates via CSS with the ref left unattached).
export function useLift(): [boolean, (commit: () => void, delay?: number) => void, (el: HTMLElement | null) => void] {
  const [closing, setClosing] = useState(false);
  const timer = useRef<TimerHandle | undefined>(undefined);
  const elRef = useRef<HTMLElement | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Attach to the expand body's root element; it is measured here when the collapse starts
  const liftRef = useCallback((el: HTMLElement | null) => { elRef.current = el; }, []);
  useLayoutEffect(() => {
    if (!closing) return;
    const el = elRef.current;
    if (!el) return; // no expand body mounted (loop groups animate .lp-kids via CSS instead)
    // Pin the current height, commit it, then transition to 0: the following messages move
    // up together with the retracting body, no blank gap before the unmount
    el.style.height = `${el.scrollHeight}px`;
    el.style.overflow = "hidden";
    void el.offsetHeight;
    el.style.transition = "height .2s ease-out, opacity .2s ease-out, margin-bottom .2s ease-out";
    el.style.height = "0px";
    el.style.opacity = "0";
    el.style.marginBottom = "0";
  }, [closing]);
  const close = (commit: () => void, delay = 210) => {
    setClosing(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setClosing(false);
      commit();
    }, delay);
  };
  return [closing, close, liftRef];
}

// ---------- Trailing +n/−n line-count changes (shared by edit rows / rows inside change groups) ----------
export function Counts({ item }: { item: Pick<ToolItem, "added" | "removed"> }) {
  return (
    <>
      {(item.added ?? 0) > 0 && <> <span className="add">{`+${item.added}`}</span></>}
      {(item.removed ?? 0) > 0 && <> <span className="del">{`−${item.removed}`}</span></>}
    </>
  );
}

// ---------- This call's own diff (shared by the edit row's expansion request gate and EditBrief) ----------
// Prefer the file-specific diff from details.perFileResults (multi-file apply_patch), else the
// reply's diffContent. Both land with tool_update, so this is read live rather than snapshotted
// at expansion time: a row expanded while the tool was still running (which fell back to the
// git-diff cache) switches to the real per-call diff the moment it arrives.
export function ownDiffOf(item: ToolItem, path: string): string | undefined {
  return perFileDiffOf(item, path) ?? item.diffContent;
}

// One file's diff inside a multi-file event (details.perFileResults), no diffContent fallback
function perFileDiffOf(item: ToolItem, path: string): string | undefined {
  const perFiles = (item.details as { perFileResults?: { path?: string; diff?: unknown }[] } | undefined)?.perFileResults;
  if (!Array.isArray(perFiles) || !path) return undefined;
  const match = perFiles.find((f) =>
    typeof f?.path === "string" && (f.path === path || f.path.endsWith("/" + path) || path.endsWith("/" + f.path)),
  );
  return match && typeof match.diff === "string" ? match.diff : undefined;
}

// Per-file +n/−n for the chip list of a multi-file event: item.added/removed are the whole
// event's totals, so the counts are recounted from each file's own diff. Nothing when a file
// carries no diff (delete / rename / binary) — a 0/0 badge next to its name would be a lie.
export function FileCounts({ item, path }: { item: ToolItem; path: string }) {
  const diff = perFileDiffOf(item, path);
  if (!diff) return null;
  let added = 0;
  let removed = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++") || line.startsWith("---") || line.startsWith("@@")) continue; // headers, same rule as the host's diffStats
    if (line.startsWith("+")) added++;
    else if (line.startsWith("-")) removed++;
  }
  return <Counts item={{ added, removed }} />;
}

// ---------- Brief diff body for the edit row's inline expansion ----------
// Diff source: ownDiffOf (the real modification from this tool response, takes priority) →
// briefDiffCache[path] (git diff; the right-panel detail and inline expansion share one response).
// The per-call diff lives on the item, so multiple edits to the same file each see their own on
// expansion without overwriting each other.
export function EditBrief({ item, path, liftRef }: { item: ToolItem; path: string; liftRef?: (el: HTMLElement | null) => void }) {
  const briefDiffCache = useAppStore((s) => s.briefDiffCache); // Map reference: response/placeholder writes trigger a redraw
  const diff = ownDiffOf(item, path) ?? briefDiffCache.get(path);
  const cls = "ed-brief drop";
  if (diff === undefined) {
    // Two kinds of "not yet arrived": the tool itself is still running (this response not
    // arrived → Spin), or the response arrived but the git diff request is in flight (tool
    // already finished → keep the original text). Same criterion: item.running
    return (
      <DetailCard className={cls} liftRef={liftRef}>
        <div className="text-faint text-ui-base py-[12px] px-[10px]">{item.running ? <Spin /> : t("common.loading")}</div>
      </DetailCard>
    );
  }
  if (!diff) return <DetailCard className={cls} liftRef={liftRef}><div className="text-faint text-ui-base py-[12px] px-[10px]">{t("chat.noDiffContent")}</div></DetailCard>;
  return (
    <DetailCard className={cls} liftRef={liftRef}>
      <LightweightDiff diff={diff} lang={langOfPath(path)} />
    </DetailCard>
  );
}

// ---------- Expandable read row (shared by standalone reads / entries inside lookup groups, interaction matches the edit row) ----------
// Click the whole row to expand/collapse; the expand body shows the raw text read this time
// (details.displayContent.text, no line-number prefixes), line numbers from
// startLine/lineNumbers with sequential indices as the fallback. No content means not expandable.

/** Format a line range the way the TUI suffixes a read path: `:140-215` (single line `:140`). */
function fmtRange(start: number, end: number): string {
  return start === end ? `:${start}` : `:${start}-${end}`;
}

// The row's `:start-end` badge. Shown only for partial reads; full reads carry none:
// 1. an explicit selector in args.path (the range the model asked for, TUI parity);
// 2. the lines actually shown — elided lineNumbers endpoints, truncation's shownRange,
//    or a summarized read's span (no lineNumbers at all; sequential numbering applies);
//    suppressed when the derived span covers the whole file (totalLines).
export function readRangeLabel(item: ToolItem): string {
  const d = item.details;
  const sel = readSelectorRange(item.args?.path);
  if (sel) return fmtRange(sel[0], sel[1]);
  const dc = d?.displayContent;
  let start: number | undefined;
  let end: number | undefined;
  if (Array.isArray(dc?.lineNumbers)) {
    for (const n of dc.lineNumbers) {
      if (typeof n !== "number") continue;
      if (start === undefined || n < start) start = n;
      if (end === undefined || n > end) end = n;
    }
  }
  if (start === undefined && d?.shownRange) {
    start = d.shownRange.start;
    end = d.shownRange.end;
  }
  if (start === undefined && typeof d?.summary?.lines === "number" && dc?.text) {
    start = dc.startLine ?? 1;
    end = start + d.summary.lines - 1;
  }
  if (start === undefined || end === undefined) return "";
  if (typeof d?.totalLines === "number" && start <= 1 && end >= d.totalLines) return "";
  return fmtRange(start, end);
}

// Project-relative display for read rows: paths under the session cwd drop the prefix,
// everything else (URLs, absolute paths outside the project) stays as-is
function relToCwd(p: string, cwd?: string) {
  if (!cwd || !p) return p;
  const base = cwd.endsWith("/") ? cwd : cwd + "/";
  return p.startsWith(base) ? p.slice(base.length) : p;
}

export function ReadRow({ item, inGroup }: { item: ToolItem; inGroup?: boolean }) {
  let path = uniqueFiles(item.files?.length ? item.files : item.args?.path ? [item.args.path] : [])[0] || "";
  if (!path && item.text) {
    const m = item.text.match(/^\[read:\s*(.+?)\]$/);
    if (m) path = m[1].trim();
  }
  const cleanPath = stripReadSelector(path);
  // Rows read project-relative; anything outside the session cwd (URLs, sibling projects)
  // keeps its absolute form so the path still identifies the file
  const cwd = useAppStore((st) => (st.activePath ? st.openSessions.get(st.activePath)?.cwd : undefined));
  const shownPath = relToCwd(cleanPath, cwd);
  const { dir } = splitPath(shownPath);
  const rangeLabel = readRangeLabel(item);
  const [closing, close, liftRef] = useLift();
  // The expand body reads details.displayContent. Missing content has two kinds: result not
  // yet arrived (item.running, e.g. "expanded by default while running" set readExpanded
  // before details arrived) and never present (directory reads, empty results). The former
  // shows a Spin placeholder when expanded, the latter is never expandable; when dc is absent
  // never take properties off dc.text, otherwise any single render insertion at runtime blows
  // up the whole component tree (BUG-016: root cause of the black screen while /goal streamed)
  const dc = item.details?.displayContent;
  const running = !!item.running;
  const canOpen = !item.details?.isDirectory && (!!dc || running);
  const open = item.readExpanded && !closing && canOpen;
  // Image reads carry no displayContent.text: the row (and file name) opens the right-panel
  // image preview instead of the text expand body
  const isImage = IMAGE_EXTS[cleanPath.split(".").pop()?.toLowerCase() ?? ""];
  const hasContent = !!dc?.text || isImage;
  // Expand-state write channel: standalone rows live in session.items (including inside loop groups), sub-items of lookup groups live in item.group
  const writeExpand = (fn: (it: ToolItem) => void) => (inGroup ? patchGroupSub(item, fn) : patchActiveItem(item, fn));
  const toggle = () => {
    if (item.readExpanded) close(() => writeExpand((it) => { it.readExpanded = false; }));
    else writeExpand((it) => { it.readExpanded = true; });
  };
  return (
    <>
      {/* In-group compact state reuses chg-item (same spacing as edit rows inside change groups); standalone rows keep act.read. The leading icon belongs to the group title row only, same as the change/terminal/device sub-rows. */}
      {item.details?.isDirectory ? (
        <div className={inGroup ? "chg-item" : "act read"}>
          {!inGroup && <Icon name="folder" size={15} />}
          {cleanPath ? <Ellip className="path" title={cleanPath}>{cleanPath}</Ellip> : item.text || "read"}
        </div>
      ) : (
      <div
        className={inGroup ? "chg-item" : "act read"}
        style={canOpen || isImage ? { cursor: "pointer" } : undefined}
        onClick={isImage ? () => openReadFileInSidebar(item, path || cleanPath) : canOpen ? toggle : undefined}
      >
        {!inGroup && <Icon name="file" size={15} />}
        <Ellip className="path" title={cleanPath}>{item.intent || cleanPath || item.text || "read"}</Ellip>
        {cleanPath && (
          <>
            <FileChip path={cleanPath} nameClass={hasContent ? "ed-name" : ""} onNameClick={hasContent ? () => openReadFileInSidebar(item, path || cleanPath) : undefined} />
            {dir && <Ellip className="path" title={cleanPath}>{dir}</Ellip>}
            {rangeLabel && <span className="path">{rangeLabel}</span>}
          </>
        )}
        {running && <Spin />}
        {canOpen && (
          <span className={"ed-arrow" + (open ? " open" : "")}>
            <Icon name="chevronRight" />
          </span>
        )}
      </div>
      )}
      {/* Body stays mounted while closing (gate on readExpanded alone, not the arrow's `open`) so useLift can animate its height; the commit unmounts it */}
      {item.readExpanded && canOpen && (dc ? (
        <ReadBrief text={dc.text} startLine={dc.startLine} lineNumbers={dc.lineNumbers} lang={langOfPath(cleanPath || path)} liftRef={liftRef} />
      ) : (
        <DetailCard className="ed-brief drop" liftRef={liftRef}>
          <div className="text-faint text-ui-base py-[12px] px-[10px]"><Spin /></div>
        </DetailCard>
      ))}
    </>
  );
}

// Line cap for the read brief expand body: overlong reads render only the first MAX lines
// inline, avoiding multi-thousand-line DOM and highlight stalls
// (users are hinted to click the file name to view the full file in the right panel)
const MAX_READ_BRIEF_LINES = 500;

// Read expand body: line-number gutter + raw text (reuses the ldiff row structure, no
// add/remove coloring); syntax highlighting when lang matches
function ReadBrief({ text, startLine, lineNumbers, lang, liftRef }: { text?: string; startLine?: number; lineNumbers?: number[] | null; lang: string | null; liftRef?: (el: HTMLElement | null) => void }) {
  const allLines = useMemo(() => String(text || "").split("\n"), [text]);
  const omitted = Math.max(0, allLines.length - MAX_READ_BRIEF_LINES);
  const lines = useMemo(() => (omitted > 0 ? allLines.slice(0, MAX_READ_BRIEF_LINES) : allLines), [allLines, omitted]);
  const code = useMemo(() => lines.join("\n"), [lines]);
  const tokens = useCodeTokens(code, lang);
  return (
    <DetailCard className="ed-brief drop" liftRef={liftRef}>
      <div className="ldiff">
        <div className="ldiff-scroll">
          {lines.map((ln, i) => (
            <div key={i} className="ldiff-row">
              <span className="ldiff-gutter" aria-hidden="true">{lineNumbers?.[i] ?? (startLine ?? 1) + i}</span>
              <code className="ldiff-code">{tokens?.[i] ? <CodeTokens line={tokens[i]} /> : ln || " "}</code>
            </div>
          ))}
          {omitted > 0 && (
            <div className="py-[6px] px-[12px] text-faint text-ui-xs">
              {t("chat.readOmitted", { count: omitted })}
            </div>
          )}
        </div>
      </div>
    </DetailCard>
  );
}

// ---------- Right-panel linkage ----------
// An edit row's file name opens the right panel's gitdiff detail (expanded)
export function openFileDiffInSidebar(path: string) {
  const st = useAppStore.getState();
  const s = st.activePath ? st.openSessions.get(st.activePath) : undefined;
  if (!s || !s.isGit) return;
  st.setBriefDiff(path, undefined); // the detail and inline expansion share one response
  expandRightPanel("gitdiff", {
    selectedFile: path,
    fileDiffCache: { ...st.fileDiffCache, loading: true, path },
    briefDiffPending: path,
  });
  st.send({ type: "get_file_diff", cwd: s.cwd, path });
}

// A read row's file name: the file view renders immediately with the read content while the
// full file is requested — the whole file shows once the response arrives
export function openReadFileInSidebar(item: ToolItem, path: string) {
  const d = item.details;
  const st = useAppStore.getState();
  const s = st.activePath ? st.openSessions.get(st.activePath) : undefined;
  // The raw path may carry selectors (path:59-123 / path:683:raw): strip all selector
  // segments to get a clean path, and take the first line range in the selector for
  // right-panel line highlight. The range is read off args.path — resolvedPath and the files
  // backfill are clean, so reading the selector off `raw` (resolvedPath-first) yields null
  const raw = String(d?.resolvedPath || item.args?.path || path);
  let clean = stripReadSelector(raw);
  if (!clean.startsWith("/")) clean = (s?.cwd || "") + "/" + clean;
  // Image reads carry no displayContent.text — view via the right-panel image preview
  if (IMAGE_EXTS[clean.split(".").pop()?.toLowerCase() ?? ""]) {
    openImagePathPanel(clean);
    return;
  }
  if (!d?.displayContent?.text) return;
  const offset = typeof item.args?.offset === "number" ? item.args.offset : undefined;
  const limit = typeof item.args?.limit === "number" ? item.args.limit : undefined;
  let reqRange: [number, number] | null = readSelectorRange(item.args?.path);
  if (!reqRange && (offset !== undefined || limit !== undefined)) {
    const start = offset ?? 1;
    reqRange = [start, limit !== undefined ? start + limit - 1 : start];
  }
  expandRightPanel("file", {
    fileView: {
      path: clean,
      text: d.displayContent.text,
      startLine: d.displayContent.startLine || 1,
      lineNumbers: Array.isArray(d.displayContent.lineNumbers) ? d.displayContent.lineNumbers : null,
      reqRange,
    },
    fileViewPending: clean,
  });
  st.send({ type: "read_file", path: clean });
}

// Open a local image (message-stream entry points: read rows, image chips in markdown) in the
// right-panel image preview, expanding the panel over the process card. Markdown image sources
// are as often project-relative as absolute, and read_image resolves against the HOST process
// cwd, so qualify against the session cwd here (read rows pass an absolute path already).
export function openImagePathPanel(full: string) {
  const st = useAppStore.getState();
  const s = st.activePath ? st.openSessions.get(st.activePath) : undefined;
  const abs = full.startsWith("/") ? full : (s?.cwd ?? "") + "/" + full;
  openImageFileView(abs);
  expandRightPanel("file");
}
