// Message item list → JSX: consecutive edit events (edit/write/apply_patch) merge into one
// "Changes" group, steer bubbles pending consumption are collected and rendered together at
// the end (before consumption they always sit below the processing area); a run of >=3
// consecutive read-only events folds into one ReadonlyGroup block, everything else
// dispatches per item. Migrated from renderItemList/appendChatItem in ui/chat.js;
// railEntries are collected along the traversal (message rail data: one tick per message —
// the key shares the same source as the data-fk anchors; MsgRail locates the DOM by key).
import { Fragment } from "react";
import type { ReactElement, ReactNode } from "react";
import type { AdvisorItem, AdvisorNote, ChatItem, RailEntry, UserItem, AssistantItem } from "./chat-types";
import { isJunkPlaceholder } from "../../store";
import { useAppStore } from "../../store/index";
import { isEditEvent, isReadEvent, isCmdEvent, isDeviceEvent, deviceNameOf } from "./util";
import { railToolText } from "../../shell";
import UserMsg from "./UserMsg";
import AssistantMsg from "./AssistantMsg";
import TurnActs from "./TurnActs";
import RunChanges from "./RunChanges";
import AutomationCard from "./AutomationCard";
import OutReply from "./OutReply";
import ThinkingRow from "./ThinkingRow";
import ToolRow from "./ToolRow";
import MdSurface from "./MdSurface";
import BashRow from "./BashRow";
import LoopGroup, { loopSummaryText } from "./LoopGroup";
import ReadonlyGroup, { roSummaryText } from "./ReadonlyGroup";
import LiveProcess from "./LiveProcess";
import AdvisorCard, { AdvisorInline } from "./AdvisorCard";
import TtsrRow from "./TtsrRow";
import BranchSwitcher from "./BranchSwitcher";
import type { BranchNavInfo, BranchRenderCtx } from "./branch-nav";
import { t } from "../../i18n";
import { stripQuote } from "../../lib/conversation-quote";

// Ambient branch-pager context for the current top-level render pass (a
// railEntries-style side channel): nested renderItems calls (loop groups,
// read-only folds) inherit it, so fork-host bubbles inside those groups mount
// their pager too. Installed only by the top-level MessagePage pass and
// cleared before it returns — a later pass without a map never wraps stale.
let branchCtx: BranchRenderCtx | null = null;

// lastFk records the render-order-latest bubble per entryId (multi-bubble
// entries host the pager on their last bubble); BranchSwitcher reads it after
// the traversal has finished.
function makeBranchPager(item: UserItem | AssistantItem, key: string): ReactElement | null {
  const ctx = branchCtx;
  const eid = item.entryId;
  if (!ctx || !eid) return null;
  const info = ctx.map.get(eid);
  if (!info) return null;
  ctx.lastFk.set(eid, key);
  return <BranchSwitcher fk={key} entryId={eid} info={info} ctx={ctx} />;
}

function withBranchPager(node: ReactElement, item: AssistantItem, key: string): ReactElement {
  const pager = makeBranchPager(item, key);
  if (!pager) return node;
  return (
    <div className="bsw" data-eid={item.entryId} key={key}>
      {node}
      <div className="bsw-actions">{pager}</div>
    </div>
  );
}

// Single message → JSX (the railEntries side effect is collected along the render path, same
// order as the former appendChatItem's push)
function appendItem(item: ChatItem, key: string, railEntries: RailEntry[]): ReactElement | null {
  if (item.role === "user") {
    railEntries.push({ key, role: "user", text: stripQuote(item.text) });
    // pending rides along as a captured scalar: applySteerConsumed mutates it in place,
    // so memo cannot rely on the item reference alone (same pattern as the tool row below)
    return <UserMsg item={item} fk={key} key={key} pending={item.pending} branch={makeBranchPager(item, key)} />;
  }
  if (item.role === "assistant") {
    if (isJunkPlaceholder(item.text)) return null; // junk placeholder messages render nothing and stay off the rail
    railEntries.push({ key, role: "assistant", text: item.text });
    // entryId rides along for the branch pager (memo parity with UserMsg's item prop)
    return withBranchPager(<AssistantMsg text={item.text} fk={key} key={key} entryId={item.entryId} />, item, key);
  }
  if (item.role === "thinking") {
    // The thinking label always shows under any setting; hideThinkingBlock only decides the
    // default expand state (controlled by streaming events in the store)
    railEntries.push({ key, role: "thinking", text: item.thinking || item.text });
    return <ThinkingRow item={item} fk={key} key={key} />;
  }
  if (item.role === "tool") {
    railEntries.push({ key, role: "tool", text: railToolText(item) });
    // `out://` replies read as the agent talking to the user, mid-turn. They render as their
    // own block (never inside the tool card): a folded compact row or a merged terminal group
    // would otherwise swallow the only copy the user ever sees. Items carrying replies also
    // stay out of the command group below for the same reason.
    // A `write` to out:// takes that further and replaces its row (base parity: the reply
    // component is what mounts in the TUI, not the tool card); its body streams in first
    // (item.streamText) and the settled reply array wins once the call ends.
    const replies = item.replies;
    const replyWrite = isOutReplyWrite(item);
    const cardTexts = replyWrite ? (replies?.length ? replies : item.streamText ? [item.streamText] : undefined) : replies;
    // Empty reply (refused write, or before the body streams in): keep the tool row so the
    // call and its error stay visible instead of leaving a hole.
    const hideRow = replyWrite && !!cardTexts?.length;
    return (
      <Fragment key={key}>
        {/* The extra scalars are mutation snapshots (T2): tool_update mutates the item in
            place (same object reference), so memo compares these captured values instead —
            only rows whose own data changed re-render on a delta flush */}
        {hideRow ? null : (
          <ToolRow
            item={item}
            output={item.output}
            running={!!item.running}
            files={item.files}
            added={item.added}
            removed={item.removed}
            todo={item.todo}
            details={item.details}
            diffContent={item.diffContent}
            streamText={item.streamText}
            streamDiff={item.streamDiff}
          />
        )}
        {cardTexts?.length ? <OutReply texts={cardTexts} key={key + "-out"} /> : null}
      </Fragment>
    );
  }
  if (item.role === "loop") {
    railEntries.push({ key, role: "meta", text: loopSummaryText(item) });
    return <LoopGroup item={item} fk={key} railEntries={railEntries} key={key} />;
  }
  // Local bash execution rows (! prefix): not merged into groups, rendered one by one
  if (item.role === "bash") {
    railEntries.push({ key, role: "bash", text: item.text });
    return <BashRow item={item} key={key} />;
  }
  if (item.role === "meta") {
    railEntries.push({ key, role: "meta", text: item.text });
    return <div className="act" key={key}>{item.text}</div>;
  }
  // Phase separator row (background compact / handoff / rename): centered text between
  // horizontal lines, not in the left-aligned action rows
  if (item.role === "phase") {
    railEntries.push({ key, role: "meta", text: item.text });
    return (
      <div className="act phase" key={key}>
        <i className="ph-line" />
        <span>{item.text}</span>
        <i className="ph-line" />
      </div>
    );
  }
  // TTSR rule-injection notice: a read-only row with no rail tick of its own — it either sits
  // inside a read-only fold run or stands alone at the interruption point
  if (item.role === "ttsr") return <TtsrRow item={item} key={key} />;
  // Advisor rows are dispatched by renderItems (they expand into an inline row plus a
  // card); reaching here means a caller skipped that, so drop instead of drawing an error.
  if (item.role === "advisor") return null;
  railEntries.push({ key, role: "err", text: item.text });
  return <div className="act err" key={key}>{`✗ ${item.text}`}</div>;
}

/** Automation created by this item, if any: direct tool call, 19.1+ bash toolCommands, or legacy xd:// dispatch. */
function createdAutomationOf(item: ChatItem): { id: string; title: string } | undefined {
  const ofTool = (it: ChatItem): { id: string; title: string } | undefined => {
    if (it.role !== "tool") return undefined;
    const d = it.details as any;
    if (d?.automation?.id) return d.automation;
    if (d?.xdev?.inner?.automation?.id) return d.xdev.inner.automation;
    if (Array.isArray(d?.toolCommands)) {
      for (const cmd of d.toolCommands) {
        if (cmd?.inner?.automation?.id) return cmd.inner.automation;
      }
    }
    return undefined;
  };
  const direct = ofTool(item);
  if (direct?.id) return direct;
  if (item.role === "loop") {
    for (const sub of item.items ?? []) {
      const hit = ofTool(sub);
      if (hit?.id) return hit;
    }
  }
  return undefined;
}

// Mutation signature of a folded read-only run (T2): the run's tool rows mutate in place
// (tool_update assigns files/output/running/...), and ReadonlyGroup receives a freshly
// built subs array every traversal, so its memo compares this captured string plus the
// sub-item identities instead of the array reference.
function readonlySig(subs: ChatItem[]): string {
  let sig = "";
  for (const it of subs) {
    const t = it as ChatItem & {
      files?: string[];
      added?: number;
      removed?: number;
      output?: string;
      running?: boolean;
      todo?: unknown;
      details?: unknown;
      diffContent?: string;
      expanded?: boolean;
    };
    sig += `${t.files?.length ?? 0},${t.added ?? 0},${t.removed ?? 0},${t.output?.length ?? 0},${t.running ? 1 : 0},${t.todo ? 1 : 0},${t.details ? 1 : 0},${t.diffContent ? 1 : 0};`;
    // A ttsr row's disclosure state lands in place, so the memoized block must see it
    if (t.role === "ttsr") sig += t.expanded ? "e" : "-";
  }
  return sig;
}

// The tail assistant of this turn's output:
// 1. Valid only at top level (pfx === "") and for non-junk messages; sub-items inside loop groups do not show.
// 2. If a tool, loop group, bash, or a later valid assistant appears between it and the next user, do not show.
// 3. If no user is encountered until the list end (currently the latest turn), the flow must have finished (not streaming, no draft, no running tool).
function isTurnTailAssistant(items: ChatItem[], i: number, pfx: string): boolean {
  if (pfx !== "") return false;
  let hasLaterUser = false;
  for (let j = i + 1; j < items.length; j++) {
    const next = items[j];
    if (next.role === "user") {
      hasLaterUser = true;
      break;
    }
    // If a later tool, loop group, or bash exists, the flow continues after this output; do not show
    if (next.role === "tool" || next.role === "loop" || next.role === "bash") {
      return false;
    }
    // If a later valid assistant exists, this is not the last output segment; do not show
    if (next.role === "assistant" && !isJunkPlaceholder(next.text)) {
      return false;
    }
  }
  // No next user after it means it belongs to the current latest turn: if the flow has not
  // finished (streaming/draft/running item), do not show
  if (!hasLaterUser) {
    const st = useAppStore.getState();
    const active = st.activePath ? st.openSessions.get(st.activePath) : undefined;
    if (active?.streaming || active?.assistantDraft) {
      return false;
    }
    if (items.some((it) => (it as { running?: boolean }).running)) {
      return false;
    }
  }
  return true;
}

// The acts row copies the whole turn output: one reply can arrive as several assistant
// items (text, tool calls, then a closing line) that render as one merged block, while the
// tail item's text holds only the last segment. Steer bubbles do not break the turn.
function turnReplyText(items: ChatItem[], i: number): string {
  const parts: string[] = [];
  for (let j = i; j >= 0; j--) {
    const it = items[j];
    if (it.role === "user" && it.pending !== "steer") break;
    if (it.role === "assistant" && !isJunkPlaceholder(it.text)) parts.unshift(it.text);
  }
  return parts.join("\n\n");
}

// Advisor batch → nodes. A visible process keeps its blocking notes where they fired
// (the batch's position in the stream IS the injection point); everything else joins the
// turn-tail card. With the process collapsed nothing inline survives, so the caller hands
// the whole batch to the card instead (inline = false).
function advisorNodes(item: AdvisorItem, key: string, inline: boolean): ReactElement[] {
  const out: ReactElement[] = [];
  const blockers = inline ? item.notes.filter((n) => (n.severity ?? "concern") === "blocker") : [];
  const cardNotes = blockers.length ? item.notes.filter((n) => (n.severity ?? "concern") !== "blocker") : item.notes;
  if (blockers.length) out.push(<AdvisorInline notes={blockers} key={key + "-in"} />);
  if (cardNotes.length) out.push(<AdvisorCard notes={cardNotes} key={key + "-card"} />);
  return out;
}

// Agent process display style (ui.prefs.agentProcessStyle):
//   standard — a work segment (everything between two outputs, edits excluded) folds into one
//              block; edit/write rows stay on their own row and end the segment
//   detailed — no segment fold and no live fold; consecutive read events stop merging too,
//              while the other same-type groups (change/terminal/device) still merge
//   expanded — "complete": every row lays out on its own, no merging at all
//   concise  — folds like standard plus edit/write inside the segment, and the live segment
//              (LiveProcess) refuses to expand
function processStyle(): "standard" | "detailed" | "expanded" | "concise" {
  const v = useAppStore.getState().uiPrefs.agentProcessStyle;
  return v === "detailed" || v === "expanded" || v === "concise" ? v : "standard";
}

// Consecutive read events (the "explored N files" group): only the folding styles merge them.
// Standard and concise already hide the rows behind one card, so the group shapes their body.
function mergesReadGroup(): boolean {
  const v = processStyle();
  return v === "standard" || v === "concise";
}

// Same-type merging for the other groups (change/terminal/device): the folding styles plus
// detailed, which dropped only the read-group fold. "expanded" lays every row out alone.
function mergesSameType(): boolean {
  const v = processStyle();
  return v === "standard" || v === "concise" || v === "detailed";
}

// A running row whose "expand while running" switch is on (Ctrl+T / Ctrl+O) stays out of
// every fold: it lays out expanded on its own, then joins the block once it completes (the
// next event turns running/streaming off). Switched off, folds keep swallowing it as before —
// including a write/edit row whose live body previews: EditRow renders that preview under the
// same switch, so folded and invisible stay consistent.
function liveOpen(item: ChatItem): boolean {
  const p = useAppStore.getState().uiPrefs;
  if (item.role === "thinking") return !!item.streaming && p.showThinking;
  return item.role === "tool" && !!item.running && p.expandToolOutput;
}

// Rows that belong to a work segment: every tool event except output (`out://` replies) —
// output never folds and it cuts the segment. Edit/write are the other two exceptions, and
// the scan enforces them through foldsEdits() (the live collector through isEditEvent).
// Everything else folds, `ask` included: its form renders out of the stream (MainColumn), so
// folding the row away never hides the question.
function isProcessEvent(item: ChatItem): boolean {
  return item.role === "tool" && !hasOutReply(item);
}

// Rows that stand alone outside the concise style and cut the segment: edit/write/apply_patch,
// and the ACP compression milestone (compress_context folds the context — something the
// reader must see happen, so it never hides inside a segment).
function isStandaloneEvent(item: ChatItem): boolean {
  if (item.role !== "tool") return false;
  return item.name === "compress_context" || isEditEvent(item);
}

// Whether a work segment swallows those rows. Only the concise style folds them in; every
// other style keeps them on their own row, where they also end the segment.
function foldsEdits(): boolean {
  return processStyle() === "concise";
}

/** Rows the live segment collects: process events plus the fold-riding bookkeeping rows
 *  (thinking, request errors, TTSR notices). Edit rows stay out unless the style folds
 *  edits — the same rule the segment scan applies.
 *  Only the folding styles gather a live segment at all: under the flat styles the intent
 *  row has no body, and every row lays out inline. */
function liveCollects(item: ChatItem): boolean {
  const style = processStyle();
  if (style !== "standard" && style !== "concise") return false;
  if (item.role === "thinking" || item.role === "error" || item.role === "ttsr") return true;
  return isProcessEvent(item) && (foldsEdits() || !isStandaloneEvent(item));
}

// Scans a work segment starting at items[i]: everything until the next output (assistant
// text), the turn boundary, an edit row (unless the style folds edits), or a row that must
// stand alone. Thinking, request-error and TTSR-injection rows are collected into the block
// but not counted; a running row that liveOpen() keeps out breaks the scan.
// min is 1 under standard/concise — output is the only thing that never folds, so after each
// output the work behind it collapses into one row — and Infinity under the flat styles,
// where every row lays out on its own.
// Error rows must not break the scan: a mid-run request failure (e.g. socket closed) would
// otherwise split one flow into fragments that never fold.
function scanProcessSegment(items: ChatItem[], i: number): { run: ChatItem[]; next: number } | null {
  const style = processStyle();
  const min = style === "standard" || style === "concise" ? 1 : Infinity;
  const foldEdits = foldsEdits();
  const run: ChatItem[] = [];
  let count = 0;
  let j = i;
  while (j < items.length) {
    const it = items[j];
    if (liveOpen(it)) break; // the running row renders standalone outside the block
    if (isProcessEvent(it)) {
      if (!foldEdits && isStandaloneEvent(it)) break;
      run.push(it);
      count++;
      j++;
    } else if (it.role === "thinking" || it.role === "error" || it.role === "ttsr") {
      run.push(it);
      j++;
    } else break;
  }
  return count >= min ? { run, next: j } : null;
}

/** A `write` whose target is the reply channel: it renders as an OutReply card, not a tool row. */
function isOutReplyWrite(item: ChatItem): boolean {
  return item.role === "tool" && item.name === "write" && String(item.args?.path ?? "").startsWith("out://");
}

/** A row that carries `out://` replies renders on its own (see the tool branch above). */
function hasOutReply(item: ChatItem): boolean {
  return item.role === "tool" && (!!item.replies?.length || isOutReplyWrite(item));
}

// Start of the streaming turn's current segment: the first row after its last cut. A cut is
// anything that never folds and therefore reads as output of its own — an assistant output,
// an `out://` mid-turn reply (output's variant) — or an edit row, which stands on its own
// outside the concise style (concise keeps edits inside the segment, so there only output
// cuts). Everything before that boundary already folded into cards.
function liveSegmentStart(items: ChatItem[]): number {
  let lastUser = -1;
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i].role === "user") {
      lastUser = i;
      break;
    }
  }
  for (let i = items.length - 1; i > lastUser; i--) {
    const it = items[i];
    if (it.role === "assistant" && !isJunkPlaceholder(it.text)) return i + 1;
    if (hasOutReply(it)) return i + 1;
    if (!foldsEdits() && isStandaloneEvent(it)) return i + 1;
  }
  return lastUser + 1;
}

/** opt.noReadonlyFold: the segment fold is skipped (used by a fold body's expansion, whose
 *  items are already the folded segment — re-scanning them would nest a block inside itself
 *  and recurse infinitely). opt.live: the turn is still streaming, so its current segment is
 *  handed to LiveProcess instead of laying out inline (one intent row over a collapsed body). */
export function renderItems(
  items: ChatItem[],
  pfx: string,
  railEntries: RailEntry[],
  streamTail?: ReactNode,
  opts?: { noReadonlyFold?: boolean; live?: boolean; branchNav?: Map<string, BranchNavInfo> | null },
): ReactElement[] {
  if (pfx === "" && opts?.branchNav) branchCtx = { map: opts.branchNav, lastFk: new Map() };
  if (pfx !== "") {
    const out: ReactElement[] = [];
    const pendingSteers: { item: ChatItem; key: string }[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const key = pfx + i;
      if (item.role === "user" && item.pending === "steer") {
        pendingSteers.push({ item, key });
        continue;
      }
      // Advisor batch: blocking notes keep the row's position, the rest becomes a card.
      // Reaching this container at all means the batch sits inside a visible process.
      if (item.role === "advisor") {
        out.push(...advisorNodes(item, key, true));
        continue;
      }
      // Segment fold first: it wraps the same-type groups below
      if (!opts?.noReadonlyFold && isProcessEvent(item)) {
        const g = scanProcessSegment(items, i);
        if (g) {
          railEntries.push({ key, role: "tool", text: roSummaryText(g.run) });
          out.push(<ReadonlyGroup subs={g.run} pfx={key + "-"} sig={readonlySig(g.run)} key={key} />);
          i = g.next - 1;
          continue;
        }
      }
      // The "expanded" style skips the same-type merge blocks entirely (they consume the
      // following same-type events, so gating only the group push would swallow rows)
      const mergeSameType = mergesSameType();
      if (mergeSameType && isEditEvent(item)) {
        const subs: ChatItem[] = [item];
        while (i + 1 < items.length && !liveOpen(items[i + 1]) && isEditEvent(items[i + 1])) subs.push(items[++i]);
        if (subs.length > 1) {
          const groupItem: ChatItem = { role: "tool", text: t("chat.labelChange"), group: subs };
          railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
          out.push(<ToolRow item={groupItem} key={key} />);
          continue;
        }
      }
      if (mergesReadGroup() && isReadEvent(item)) {
        const subs: ChatItem[] = [item];
        while (i + 1 < items.length && !liveOpen(items[i + 1]) && isReadEvent(items[i + 1])) subs.push(items[++i]);
        if (subs.length > 1) {
          const groupItem: ChatItem = { role: "tool", name: "read", text: t("chat.labelReadGroup"), group: subs };
          railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
          out.push(<ToolRow item={groupItem} key={key} />);
          continue;
        }
      }
      if (mergeSameType && isDeviceEvent(item) && !hasOutReply(item)) {
        const dev = deviceNameOf(item.args?.path);
        const subs: ChatItem[] = [item];
        while (i + 1 < items.length) {
          const nx = items[i + 1];
          if (liveOpen(nx) || !isDeviceEvent(nx) || hasOutReply(nx) || deviceNameOf(nx.args?.path) !== dev) break;
          subs.push(nx);
          i++;
        }
        if (subs.length > 1) {
          const groupItem: ChatItem = { role: "tool", name: "device", text: t("chat.labelDevice"), group: subs };
          railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
          out.push(<ToolRow item={groupItem} key={key} />);
          continue;
        }
      }
      if (mergeSameType && isCmdEvent(item) && !hasOutReply(item)) {
        const subs: ChatItem[] = [item];
        while (i + 1 < items.length && !liveOpen(items[i + 1]) && isCmdEvent(items[i + 1]) && !hasOutReply(items[i + 1])) subs.push(items[++i]);
        if (subs.length > 1) {
          const groupItem: ChatItem = { role: "tool", name: "cmd", text: t("chat.labelTerminal"), group: subs };
          railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
          out.push(<ToolRow item={groupItem} key={key} />);
          continue;
        }
      }
      const node = appendItem(item, key, railEntries);
      if (node) out.push(node);
      if (node && item.role === "assistant" && isTurnTailAssistant(items, i, pfx)) {
        out.push(
          <TurnActs item={item} reply={turnReplyText(items, i)} entryId={item.entryId} endMs={item.endMs} key={key + "-acts"} />,
        );
      }
    }
    for (const st of pendingSteers) {
      const node = appendItem(st.item, st.key, railEntries);
      if (node) out.push(node);
    }
    return out;
  }

  // Top-level main chat flow: grouped by turn (TurnSection) for snap-to-top
  // userNode is null for a slash-command block: the host consumes the typed command and the
  // optimistic user bubble is withdrawn (command_result consumed), so the output card has no
  // user row of its own to anchor under
  interface TurnGroup {
    key: string;
    userKey: string;
    userNode: ReactElement | null;
    flowNodes: ReactElement[];
    actsNode: ReactElement | null;
    // Notes that belong to the turn's closing card: every non-blocker batch (their rows
    // would otherwise repeat the card inline).
    advice: AdvisorNote[];
    /** Automation this turn created (automations_manage details): TurnActs then offers the
     *  jump to that task's editor. */
    createdAutomation?: { id: string; title: string };
  }

  const initialNodes: ReactElement[] = [];
  const initialAdvice: AdvisorNote[] = [];
  const turns: TurnGroup[] = [];
  let currentTurn: TurnGroup | null = null;
  const pendingSteers: { item: ChatItem; key: string }[] = [];
  // Current segment of the streaming turn (see liveSegmentStart): rendered by LiveProcess
  // at the turn's end. -1 disables the live segment (not streaming).
  const liveFrom = opts?.live ? liveSegmentStart(items) : -1;
  const liveItems: ChatItem[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const key = pfx + i;
    if (item.role === "user" && item.pending === "steer") {
      pendingSteers.push({ item, key });
      continue;
    }
    // Streaming turn: the rows after the last cut (output or edit) are the current segment.
    // Collected here and rendered by LiveProcess at the turn's end instead of laying out
    // inline, so the output/edit above stays unfolded and everything since folds under the
    // intent row. Advisor notes are not process rows and keep flowing to the closing card.
    if (liveFrom >= 0 && i >= liveFrom && liveCollects(item)) {
      liveItems.push(item);
      continue;
    }

    if (item.role === "user") {
      const userNode = appendItem(item, key, railEntries);
      if (currentTurn) {
        turns.push(currentTurn);
      }
      currentTurn = {
        key: "turn-" + key,
        userKey: key,
        userNode: userNode!,
        flowNodes: [],
        actsNode: null,
        advice: [],
      };
      continue;
    }

    let node: ReactElement | null = null;

    // A task created in this turn: its id rides the tool result's details (xd:// wraps the
    // tool's own details under .inner), so the turn's action row can offer the jump. Read
    // here, before the fold/merge scans swallow this row (i jumps past merged items).
    if (currentTurn) {
      const created = createdAutomationOf(item);
      if (created) currentTurn.createdAutomation = created;
    }

    // Advisor batch in a visible process: blocking notes keep their position, everything
    // else joins the turn's closing card. Bypassing the fold scans is the point — an
    // advisory row is not a process row, so it also breaks a read-only run it sits between.
    if (item.role === "advisor") {
      const blockers = item.notes.filter((n) => (n.severity ?? "concern") === "blocker");
      const rest = blockers.length ? item.notes.filter((n) => (n.severity ?? "concern") !== "blocker") : item.notes;
      if (blockers.length) {
        const row = <AdvisorInline notes={blockers} key={key + "-in"} />;
        if (currentTurn) currentTurn.flowNodes.push(row);
        else initialNodes.push(row);
      }
      if (rest.length) {
        if (currentTurn) currentTurn.advice.push(...rest);
        else initialAdvice.push(...rest);
      }
      continue;
    }

    // A collapsed process group hides an advice row inside it; lift the notes to the
    // turn's closing card so the injection stays readable. Expanded groups render the row
    // in place through the child-container branch.
    if (item.role === "loop" && item.collapsed) {
      const folded = (item.items ?? []).flatMap((it) => (it.role === "advisor" ? it.notes : []));
      if (folded.length) {
        if (currentTurn) currentTurn.advice.push(...folded);
        else initialAdvice.push(...folded);
      }
    }

    // Segment fold first: it wraps the same-type groups below
    if (!opts?.noReadonlyFold && isProcessEvent(item)) {
      const g = scanProcessSegment(items, i);
      if (g) {
        railEntries.push({ key, role: "tool", text: roSummaryText(g.run) });
        node = <ReadonlyGroup subs={g.run} pfx={key + "-"} sig={readonlySig(g.run)} key={key} />;
        i = g.next - 1;
      }
    }

    const mergeSameType = mergesSameType();
    if (mergeSameType && isEditEvent(item)) {
      const subs: ChatItem[] = [item];
      while (i + 1 < items.length && !liveOpen(items[i + 1]) && isEditEvent(items[i + 1])) subs.push(items[++i]);
      if (subs.length > 1) {
        const groupItem: ChatItem = { role: "tool", text: t("chat.labelChange"), group: subs };
        railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
        node = <ToolRow item={groupItem} key={key} />;
      }
    }
    if (mergesReadGroup() && !node && isReadEvent(item)) {
      const subs: ChatItem[] = [item];
      while (i + 1 < items.length && !liveOpen(items[i + 1]) && isReadEvent(items[i + 1])) subs.push(items[++i]);
      if (subs.length > 1) {
        const groupItem: ChatItem = { role: "tool", name: "read", text: t("chat.labelReadGroup"), group: subs };
        railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
        node = <ToolRow item={groupItem} key={key} />;
      }
    }
    if (mergeSameType && !node && isDeviceEvent(item) && !hasOutReply(item)) {
      const dev = deviceNameOf(item.args?.path);
      const subs: ChatItem[] = [item];
      while (i + 1 < items.length) {
        const nx = items[i + 1];
        if (liveOpen(nx) || !isDeviceEvent(nx) || hasOutReply(nx) || deviceNameOf(nx.args?.path) !== dev) break;
        subs.push(nx);
        i++;
      }
      if (subs.length > 1) {
        const groupItem: ChatItem = { role: "tool", name: "device", text: t("chat.labelDevice"), group: subs };
        railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
        node = <ToolRow item={groupItem} key={key} />;
      }
    }
    if (mergeSameType && !node && isCmdEvent(item) && !hasOutReply(item)) {
      const subs: ChatItem[] = [item];
      while (i + 1 < items.length && !liveOpen(items[i + 1]) && isCmdEvent(items[i + 1]) && !hasOutReply(items[i + 1])) subs.push(items[++i]);
      if (subs.length > 1) {
        const groupItem: ChatItem = { role: "tool", name: "cmd", text: t("chat.labelTerminal"), group: subs };
        railEntries.push({ key, role: "tool", text: railToolText(groupItem) });
        node = <ToolRow item={groupItem} key={key} />;
      }
    }

    if (!node) {
      node = appendItem(item, key, railEntries);
    }

    if (node) {
      if (currentTurn) {
        currentTurn.flowNodes.push(node);
      } else {
        initialNodes.push(node);
      }
    }

    if (node && item.role === "assistant" && isTurnTailAssistant(items, i, pfx)) {
      // Automation this turn created: a long card above the change card (flowNodes render
      // before actsNode), replacing the clock icon the acts row used to carry
      const created = currentTurn?.createdAutomation;
      if (created) {
        const autoNode = <AutomationCard id={created.id} title={created.title} key={key + "-auto"} />;
        if (currentTurn) currentTurn.flowNodes.push(autoNode);
        else initialNodes.push(autoNode);
      }
      // Files this run changed: the card sits between the output and the acts row
      // (flowNodes render before actsNode)
      const changes = item.changes;
      if (changes?.length) {
        const chgNode = <RunChanges entryId={item.entryId} changes={changes} key={key + "-chg"} />;
        if (currentTurn) currentTurn.flowNodes.push(chgNode);
        else initialNodes.push(chgNode);
      }
      const actsNode = (
        <TurnActs
          item={item}
          reply={turnReplyText(items, i)}
          entryId={item.entryId}
          endMs={item.endMs}
          key={key + "-acts"}
        />
      );
      if (currentTurn) {
        currentTurn.actsNode = actsNode;
      } else {
        initialNodes.push(actsNode);
      }
    }
  }

  if (currentTurn) {
    turns.push(currentTurn);
  }

  // If the latest turn is streaming, append the streaming tail to the end of the last turn's content
  if (streamTail && turns.length > 0) {
    turns[turns.length - 1].flowNodes.push(
      <div key="stream-tail-wrap">{streamTail}</div>,
    );
  }

  // The live segment closes the turn, after the draft: output/edit stays unfolded and the
  // rows produced since fold under the intent row.
  if (liveFrom >= 0) {
    const live = <LiveProcess items={liveItems} key="live-process" />;
    if (turns.length > 0) turns[turns.length - 1].flowNodes.push(live);
    else initialNodes.push(live);
  }

  // Closing card: after everything the turn shows, one card per turn (severity counts in
  // the head, T-n kept for the expanded body).
  if (initialAdvice.length) initialNodes.push(<AdvisorCard notes={initialAdvice} key="adv-initial" />);
  for (const t of turns) {
    if (t.advice.length) t.flowNodes.push(<AdvisorCard notes={t.advice} key={t.key + "-adv"} />);
  }

  const out: ReactElement[] = [...initialNodes];

  for (const t of turns) {
    out.push(
      <div className="turn-section" key={t.key}>
        <div className="turn-body">
          {t.userNode ? (
            <div className="sticky-user-wrap">
              <div className="sticky-user-inner">
                {t.userNode}
              </div>
            </div>
          ) : null}
          <div className="turn-flow">{t.flowNodes}</div>
        </div>
        {t.actsNode}
      </div>,
    );
  }

  for (const st of pendingSteers) {
    const node = appendItem(st.item, st.key, railEntries);
    if (node) out.push(node);
  }

  branchCtx = null; // top-level pass done: later passes without a map must not wrap stale
  return out;
}
