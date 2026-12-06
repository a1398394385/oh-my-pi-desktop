// Single funnel for process-wide shared mutable state.
// Variables read/written across modules must hang off the H object (bare ESM
// let bindings are read-only to importers, object properties can be assigned
// cross-module); containers whose reference never changes (Maps) are exported
// directly. SDK references and load-order constraints: see bootstrap.ts.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { createAgentSession } from "./bootstrap.ts";
import type { KeepaliveState } from "./keepalive.ts";
import type { AuthStorage } from "@oh-my-pi/pi-ai";
import { hostI18n } from "./i18n/host.ts";
import { normalizePathForComparison } from "@oh-my-pi/pi-utils";

// ---------- Session pool types (declared up front for profile-switch cleanup) ----------
// TranscriptItem/TurnUsage moved to the wire contract (wire/payloads.ts, A10) as
// the single source shared with the UI; re-exported here so the existing host
// import surface (translate/session-lifecycle/rpc domains) stays untouched.
// The wire version is the field superset (adds role "error" + the `intent` field).
import type { TranscriptItem, TurnUsage, AdvisorNote } from "./wire/payloads.ts";
import type { GoalController } from "./goal.ts";
import type { AssistantMessageLike } from "./assistant-text.ts";
export type { TranscriptItem, TurnUsage, AdvisorNote };
export type PoolEntry = {
  session: Awaited<ReturnType<typeof createAgentSession>>["session"];
  sessionResult: Awaited<ReturnType<typeof createAgentSession>>; // Host injection points such as setToolUIContext
  unsubscribe: () => void;
  // Every UI socket subscribed to this session's events. Local desktop and
  // remote control coexist: a session can be watched from both at once, so
  // per-session frames fan out over this set instead of a single attached ws.
  // handleLoadSession attaches a ws only when absent; ws-shared's close handler and
  // the frontend's mcp_detach (LRU eviction) remove it — detachEntryUi — and the
  // core subscriptions are torn down when the set empties.
  uiSockets: Set<{ send(data: string): unknown }>;
  // Per-socket subagent roster subscription (createSubagentView), keyed by the
  // same socket object as uiSockets; detached individually on socket close.
  uiSubViews: Map<{ send(data: string): unknown }, { unsubscribe(): void }>;
  // Whether attachEntry's once-per-entry core (session event subscription,
  // approval UI context, dequeue/queue/persistence/mcp/title listeners) is
  // live. Guard: core teardown happens when uiSockets empties, so re-attach
  // must not double-register the dequeue hook etc.
  coreAttached: boolean;
  // Sticky key for the session's request credentials (= sessionManager.getSessionId()):
  // get_limits resolves getApiKey with the same parameters as the session, so
  // with multiple accounts the detail-card quota matches the account this
  // session actually hits
  providerSessionId: string;
  // Whether the extension runner's session_start was already dispatched for
  // this entry (attachEntry re-runs on pool reuse; a repeat dispatch resets
  // extension state — keepalive would drop its capture)
  extSessionStarted?: boolean;
  // ACP dual-zone runtime handle (host/acp-runtime.ts), present only when the
  // master switch was on at session creation. Read-only here: get_context_detail
  // reports the compressed-zone / active-zone split from the runtime's latest
  // round status. Structural type so this shared state module does not depend on
  // the ACP graph.
  acpRuntime?: {
    degraded: boolean;
    roundStatus: {
      tier: "none" | "L1" | "L2" | "L3";
      zoneTokens: number;
      activeTokens: number;
    } | null;
  };
  // Extension-injected status badges (key → text, e.g. ponytail's setStatus):
  // captured by the uiCtx.setStatus injected at attachEntry, pushed to the
  // frontend as extension_status frames and snapshotted into get_capabilities.
  // Undefined text removes the key. Lives on the entry so it survives re-attach.
  extStatuses?: Map<string, string>;
  // Cache keepalive intent (source of the keepalive extension's isWanted):
  // set true when a turn truly wraps up (unread output exists), set false on
  // user create/load/send/mark_seen — only sessions the user has not seen yet are probed.
  // Writes go through keepalive-host.ts's markTurnWrapped / markSeen (A16);
  // direct assignment outside that module is a boundary violation.
  keepaliveWanted: boolean;
  // Latest keepalive runtime snapshot reported by the injected extension
  // (undefined = the extension was never injected for this entry: keepalive
  // off or the plugin double-load guard at creation time)
  keepaliveState?: KeepaliveState;
  // Session id for keepalive_status pushes fired from reportState (set right
  // after entry creation; the closure cannot capture the pre-generated id)
  keepaliveSid?: string;
  transcript: TranscriptItem[];
  assistantDraft: string; // Streaming text accumulated for the current turn, finalized at turn_end
  // Latest assistant snapshot of the streaming turn: the reply extension text renderers draw on
  // (host/assistant-text.ts), and the timestamp `ctx.ui.rerenderMessage` addresses
  assistantMessage?: AssistantMessageLike;
  // Block index inside that reply the current draft belongs to (base contentIndex)
  assistantBlock?: number;
  thinkingDraft: string;
  thinkingStartedAt: number | null;
  // Session active duration (same semantics as the TUI status-line
  // time_spent): sum of completed agent_start→agent_end windows plus the
  // in-flight window (counted from activeStartedAt); idle wall time excluded.
  // Lives with the in-memory session state; loading a past session starts
  // from 0 (matching the TUI meter, no disk backfill)
  activeMs: number;
  activeStartedAt: number | null;
  // N2 idle-eviction clock (see sweepIdlePoolSessions in rpc/session.ts):
  // stamped at creation, at every agent lifecycle event, and at core teardown
  // (last socket detach), so a session nobody watches ages out of the pool.
  lastActiveAt: number;
  path: string; // Session file path (on-disk identity)
  cwd: string;
  isGit: boolean;
  // (18.5) The old queuedTexts/consumedTexts turn_end diff backstop is gone:
  // the base now restores undelivered queued messages on abort
  // (pi-agent-core agent.ts #restoreUndeliveredQueuedMessages) and every
  // queue mutation fires onQueueChange, which session-lifecycle pushes as
  // realtime queued frames; turn_end keeps one calibration push only
  // followUp parking lot (including hidden companions, original queue
  // elements): the base's injection boundary drains the followUp queue to
  // empty, so multiple queued messages would ride out in the same run. The
  // host keeps only 1 entry in the base queue (the next to consume) and parks
  // the rest here; each agent_end puts 1 back and triggers consumption —
  // queued messages stay FIFO across turns, one independent turn each
  parkedFollowUp: any[];
  // Consumed-pending texts (queue-card double-display fix): texts already
  // announced to the UI via steer_consumed whose injection has not been
  // confirmed yet. The base keeps a dequeued message visible through the
  // preparation claim (peekFollowUpQueue/peekSteeringQueue prepend claimed
  // originals), and releasing the claim fires no onQueueChange — so the
  // realtime queued frame would re-add the consumed message to the queue
  // card for the whole turn, until the agent_end calibration drops it.
  // sendQueued filters these texts; cleared on user message_start
  // (injection confirmed) and at terminal agent_end (abort-restore
  // visibility).
  consumedPending: Set<string>;
  // Pooled MCP mounts (mcp-mount.ts): release handles for every connection
  // this session acquired (shared pool entries + private session-level
  // connections), and a generation counter fencing async mounts that complete
  // after the session was detached/evicted in the meantime
  mcpReleases: Array<() => void>;
  // In-flight mount promise (mcp-mount.ts): the prompt path awaits it (bounded)
  // so the first request carries the full tool surface; cleared on completion
  mcpMountInFlight?: Promise<void>;
  mcpMountGen: number;
  // Bumped by every abort_session RPC. A prompt still inside rpc/prompt's own
  // awaits (MCP mount, slash dispatch) when the bump lands must not reach the
  // agent afterwards: the UI already settled that submit as stopped, so Esc can
  // no longer reach abort_session and the turn would run unstoppable (a new
  // session stuck "generating", unarchivable). See handlePrompt.
  abortEpoch?: number;
  // (18.5) RpcSubagentRegistry built from this session's subagent event bus on
  // first attach (modes/rpc/rpc-subagents): control_subagent resolves live
  // subagents through it; lives on the entry so a frontend reload reuses the
  // accumulated snapshots instead of starting blind
  subagentRegistry?: unknown;
  // The session's SessionManager instance: used by rename (setSessionName) and to rebuild the transcript after compact
  manager: any;
  // User-renamed title (lazily created: unpersisted sessions are invisible to
  // listAll, so the fallback entry in list_sessions renders through this field).
  title: string | null;
  // Subagent session identity (derived from parent session file on disk)
  isSubagent?: boolean;
  parentPath?: string;
  // Set when the scheduler spawned this session for an automation: surfaced on
  // session_list rows (sidebar clock badge) and echoed as a live user-message
  // event (automation sessions have no local composer send to draw the bubble)
  automation?: { id: string; title: string; computer?: boolean };
  // Automation-run dialog deadline (seconds, spawn-time snapshot of the
  // automation settings page's approvalTimeoutSec): permission approvals in
  // this session auto-deny after it. Ask dialogs are bounded by the page's
  // askTimeoutSec instead, which the spawn writes into the session's
  // `ask.timeout` override (the base ask tool reads it). Absent = follow the
  // global ask.timeout.
  approvalTimeoutSec?: number;
  // fileMention read-back cursor: at agent_end, re-reads manager.getEntries()
  // and folds fileMention entries added since this index onto their user rows
  // (the base persists them inside prompt() with no matching event)
  mentionScanIndex: number;
  // /goal command controller: command dispatch + goal re-run scheduling (see host/goal.ts)
  goal: GoalController;
  // External-write detection: file byte size already parsed (0 = not first-scanned yet; the first scan compares the whole file)
  pollKnownSize: number;
  // Fresh session whose file is lazily persisted: the external-write poll flips
  // this off and pushes a session_list the moment the file first exists, so the
  // sidebar's pending row (copy-session-id disabled) clears mid-run instead of
  // waiting for the run-end list refetch
  awaitDiskList: boolean;
  // An external process (e.g. the CLI) has been seen writing this session:
  // once set, the notice bar stays until reload (cleared when entries are rebuilt)
  externalWrite: boolean;
  // Session file locations this entry previously owned (most recent last):
  // the SDK's persistence notice moves a contested session to a sibling file
  // and the host repoints entry.path, but the frontend keeps the path it was
  // handed at open time — path-keyed RPCs must still resolve the live entry
  // through its old locations instead of forking a second session over the
  // abandoned file
  previousPaths: string[];
};

// key = the sessionId the frontend holds
export const sessions = new Map<string, PoolEntry>();

/** Match the physical journal, including locations abandoned by a persistence
 * move. Windows scans return on-disk casing while a live entry can retain the
 * request casing; exact-string matching forks a second writer over one file. */
export function sessionEntryMatchesPath(entry: { path: string; previousPaths?: string[] }, candidate: string): boolean {
  const matches = (p: string) => normalizePathForComparison(p) === normalizePathForComparison(candidate);
  return matches(entry.path) || (entry.previousPaths?.some(matches) ?? false);
}

/**
 * Resolve a pooled session by FILE PATH — the only stable address. The pool key
 * is a runtime UUID and the on-disk id is re-minted over a session's life (see
 * "Host-side runtime identity" in session-lifecycle.ts), so callers holding
 * disk-derived addresses (sidebar rows) must go through the path. `previousPaths`
 * covers a persistence move, which leaves the frontend holding the old path.
 */
export function findPooledSession(path: string): PoolEntry | undefined {
  for (const entry of sessions.values()) {
    if (sessionEntryMatchesPath(entry, path)) return entry;
  }
  return undefined;
}

/**
 * Tell every UI channel these paths left the pool, so each one drops the slot it
 * keys them by. Callers pass the entry's `path` AND `previousPaths`: a frontend
 * handed the pre-move spelling keeps that slot alive otherwise, and its next
 * session-scoped RPC fails with errors.session.notFound (the pool UUID in it no
 * longer resolves) while the view keeps its frozen "working" line.
 */
export function broadcastSessionUnloaded(paths: Iterable<string>): void {
  const sent = new Set<string>();
  for (const p of paths) {
    if (sent.has(p)) continue;
    sent.add(p);
    eachUiWs((ws) => ws.send(JSON.stringify({ type: "session_unloaded", path: p, unloaded: true })));
  }
}

/**
 * Pooled subagent entries whose transcript lives under `sessionPath`'s artifacts dir
 * (`<session file minus .jsonl>/`, the directory handleLoadSession detects children by).
 * Deleting/archiving a parent must take its descendants along: their paths sit one or more
 * directories BELOW the parent's, so the path match every other RPC uses never sees them.
 */
export function subagentEntriesUnder(sessionPath: string, pool: Iterable<[string, PoolEntry]> = sessions): [string, PoolEntry][] {
  if (!sessionPath.endsWith(".jsonl")) return [];
  const dir = sessionPath.slice(0, -".jsonl".length) + path.sep;
  const out: [string, PoolEntry][] = [];
  for (const [key, e] of pool) if (e.isSubagent && e.path.startsWith(dir)) out.push([key, e]);
  return out;
}

/**
 * Drop the whole pool for a profile switch: unsubscribe each entry and invalidate
 * every channel's slot. No dispose — these AgentSessions belong to the profile
 * being left behind (its registry/settings), and the base's wind-down would write
 * into a profile the host no longer serves.
 */
export function releasePoolForProfileSwitch(): void {
  for (const [, entry] of sessions) {
    try {
      entry.unsubscribe?.();
    } catch {}
    broadcastSessionUnloaded([entry.path, ...(entry.previousPaths ?? [])]);
  }
  sessions.clear();
}

/**
 * Pool residency snapshot (sidebar "active tasks" list): every session the host
 * still holds in memory, disk rows or not. Pushed on attach / release and with
 * every session_list refresh — the frontend slot map (openSessions) has an LRU
 * cap, so it is not the pool truth. Subagents are filtered out: they are child
 * threads of a task already listed, not tasks themselves.
 *
 * busy = SDK isStreaming, the authoritative live-run flag: it settles
 * synchronously BEFORE the agent_start / agent_end events reach the host
 * subscription (agent.ts resets it in the consume loop before emitting), so a
 * snapshot taken inside those handlers reads the post-event truth. The host-side
 * activeStartedAt window is NOT used — it can stay open forever after a
 * re-tagged isTerminal:false agent_end (see sessionBusy).
 */

// Busy set of the last pool frame pushed by either path; the same sorted-path
// key on both sides, so the two writers cannot disagree about what the client
// currently holds.
let lastPoolBusyKey: string | null = null;

export function pushPoolSnapshot(ws: unknown): void {
  const send = (ws as { send?: (data: string) => unknown } | null | undefined)?.send;
  if (typeof send !== "function") return;
  const rows = [...sessions.entries()]
    .filter(([, e]) => !e.isSubagent)
    .map(([id, e]) => ({
      id,
      path: e.path,
      cwd: e.cwd,
      title: e.title ?? null,
      busy: e.session.isStreaming,
      // Same 80-char cut as the disk rows, so the sidebar label does not jump
      // when the persisted file replaces this pool row.
      firstMessage: (e.transcript.find((t) => t.role === "user")?.text ?? "").slice(0, 80),
    }));
  // This frame carries the busy set publishPoolIfBusyChanged compares against.
  // Leaving the cache behind let the dedupe skip a real correction: the client
  // kept busy=true from a direct snapshot while the next lifecycle publish
  // computed a key identical to the stale cache.
  lastPoolBusyKey = rows
    .filter((r) => r.busy)
    .map((r) => r.path)
    .sort()
    .join("\n");
  send.call(ws, JSON.stringify({ type: "pool_sessions", sessions: rows }));
}

/**
 * Session active-duration accounting (same as the TUI status-line time_spent)
 * for the agent_start / agent_end events, plus the cross-channel pool busy
 * broadcast: a channel that never loaded the running session (remote control
 * vs desktop, or an automation-spawned run) has no openSessions slot for it,
 * so its sidebar spinner reads the pool snapshot's busy flag instead.
 *
 * agent_end can be re-tagged isTerminal:false (a queued continuation might
 * resume) while the run is still live: the immediate republish confirms the
 * busy=true read, and the post-settle republish (waitForIdle resolves from the
 * run's unwind, after isStreaming was already reset) is what flips it to false.
 * A late false can never land on top of a live run's true — a resumed
 * continuation re-broadcasts true via its own agent_start.
 */
export function handleRunLifecycleEvent(
  entry: PoolEntry,
  ev: { type: "agent_start" } | { type: "agent_end" } | { type: "agent_pause" },
): void {
  entry.lastActiveAt = Date.now();
  if (ev.type === "agent_start") {
    if (entry.activeStartedAt === null) entry.activeStartedAt = Date.now();
  } else {
    if (ev.type === "agent_end" && entry.activeStartedAt !== null) {
      entry.activeMs += Math.max(0, Date.now() - entry.activeStartedAt);
      entry.activeStartedAt = null;
    }
    void entry.session.waitForIdle().then(publishPoolIfBusyChanged);
  }
  publishPoolIfBusyChanged();
}

// N2: agent_start/agent_end used to restringify the whole pool (plus a
// post-idle republish) on every turn even when the busy set was identical.
// The busy set only transitions through handleRunLifecycleEvent (unload /
// delete RPCs refuse while busy), so a stable key safely skips the push.
function publishPoolIfBusyChanged(): void {
  const busy: string[] = [];
  for (const e of sessions.values()) if (!e.isSubagent && e.session.isStreaming) busy.push(e.path);
  busy.sort();
  const key = busy.join("\n");
  if (key === lastPoolBusyKey) return;
  lastPoolBusyKey = key;
  eachUiWs(pushPoolSnapshot);
}

// Connected UI slots, one per channel (spec §3.4): the local desktop client
// and the remote-control client each allow exactly one concurrent connection
// — a new open kicks only its own channel's previous holder, so remote access
// never evicts the local desktop and vice versa. Modules that must not import
// rpc/ (automations/scheduler) read these from an injected notify callback to
// push frames; ws-shared assigns them on websocket open/close.
export const activeWs: { value: unknown } = { value: null };
export const activeRemoteWs: { value: unknown } = { value: null };

/** Run fn for every connected UI socket (local first, then remote when it is a different connection). Host-initiated global pushes (models / session_list / automations / settings) reach both ends of a remote-control session. */
export function eachUiWs(fn: (ws: { send(data: string): unknown }) => void): void {
  const local = activeWs.value as { send(data: string): unknown } | null;
  const remote = activeRemoteWs.value as { send(data: string): unknown } | null;
  if (local) fn(local);
  if (remote && remote !== local) fn(remote);
}

/** Fan-out sender for one session's attached UIs (local + remote coexist): pass where a function only needs to push per-session frames (approval cards, tts, incremental events) and must reach every attached socket. */
export function entryBus(entry: PoolEntry): { send(data: string): unknown } {
  return {
    send(data: string) {
      for (const w of entry.uiSockets) {
        // 3b: a slow consumer (LAN remote) grows bufferedAmount without bound
        // while deltas stream. Park frames past the high-water mark instead of
        // buffering them inside the socket: deltas must never be dropped (the
        // frontend concatenates them — a lost middle segment is lost text) and
        // must never be reordered, so the park is an ordered FIFO that delays
        // non-delta frames too (sending those directly would jump them ahead
        // of parked deltas and corrupt the transcript order).
        if (socketBufferedBytes(w) > BACKPRESSURE_HIGH_BYTES) parkStalledFrame(w, data);
        else w.send(data);
      }
    },
  };
}

// 3b backpressure parking lot, per socket (WeakMap: closed sockets drop out
// with the object). Drained by timer: Bun WS has no writable/drain callback.
const BACKPRESSURE_HIGH_BYTES = 1_000_000;
const BACKPRESSURE_LOW_BYTES = 256_000;
const BACKPRESSURE_DRAIN_MS = 100;
type StalledFrame = { raw: string; kind?: unknown };
type Stalled = { frames: StalledFrame[]; timer: Timer | null };
const stalledSockets = new WeakMap<object, Stalled>();

// Bun WS exposes bufferedAmount; the plain { send } fan-out adapters do not
// (they read as 0 — direct send, no parking).
function socketBufferedBytes(w: { send(data: string): unknown }): number {
  if (w !== null && typeof w === "object" && "bufferedAmount" in w) {
    const v = w.bufferedAmount;
    if (typeof v === "number") return v;
  }
  return 0;
}

function parkStalledFrame(w: { send(data: string): unknown }, data: string): void {
  let st = stalledSockets.get(w);
  if (!st) {
    st = { frames: [], timer: null };
    stalledSockets.set(w, st);
  }
  let kind: unknown;
  try {
    const parsed: unknown = JSON.parse(data);
    kind = parsed !== null && typeof parsed === "object" && "kind" in parsed ? parsed.kind : undefined;
  } catch {
    kind = undefined; // unparseable frames still ride the FIFO, just never merge
  }
  st.frames.push({ raw: data, kind });
  if (st.timer === null) st.timer = setTimeout(() => drainStalled(w), BACKPRESSURE_DRAIN_MS);
}

function drainStalled(w: { send(data: string): unknown }): void {
  const st = stalledSockets.get(w);
  if (!st) return;
  st.timer = null;
  if (socketBufferedBytes(w) > BACKPRESSURE_LOW_BYTES) {
    st.timer = setTimeout(() => drainStalled(w), BACKPRESSURE_DRAIN_MS);
    return;
  }
  while (st.frames.length > 0) {
    const head = st.frames.shift()!;
    // Merge the leading run of same-kind delta frames into one: deltas parked
    // over a slow window collapse to a single concatenated frame on release.
    if (head.kind === "text_delta" || head.kind === "thinking_delta") {
      while (st.frames.length > 0 && st.frames[0]!.kind === head.kind) {
        const next = st.frames.shift()!;
        head.raw = mergeDeltaFrames(head.raw, next.raw);
      }
    }
    try {
      w.send(head.raw);
    } catch {
      // Socket died while parked: the queue is undeliverable, drop it (the
      // frontend rebuilds its view from the journal on reconnect anyway).
      st.frames.length = 0;
      break;
    }
    if (socketBufferedBytes(w) > BACKPRESSURE_LOW_BYTES) break;
  }
  if (st.frames.length > 0) st.timer = setTimeout(() => drainStalled(w), BACKPRESSURE_DRAIN_MS);
  else stalledSockets.delete(w);
}

function mergeDeltaFrames(a: string, b: string): string {
  try {
    const oa: Record<string, unknown> = JSON.parse(a);
    const ob: Record<string, unknown> = JSON.parse(b);
    oa.text = String(oa.text ?? "") + String(ob.text ?? "");
    return JSON.stringify(oa);
  } catch {
    return b; // parse failure (never expected for host-built deltas): keep the later frame
  }
}

export const defaultCwd = os.homedir();

// The "work without a project" backing directory. It is app-owned: always a real
// cwd for agents (they cannot run without one) but never a registrable project —
// the project-list guards live in profile.ts / rpc/session.ts, and the frontend
// injects it as a fixed row instead of reading it from omp-desktop.json.
export const defaultWorkspaceDir = path.join(os.homedir(), ".omp-default");

/** Idempotent mkdir so the backing directory exists before any agent spawns there. */
export function ensureDefaultWorkspaceDir(): string {
  fs.mkdirSync(defaultWorkspaceDir, { recursive: true });
  return defaultWorkspaceDir;
}

// Desktop project manifest (omp-desktop.json under the current profile's config dir, full paths)
export type DesktopProjects = {
  allProjects: string[];
  removedProjects: string[];
  expandedProjects: string[];
  pinnedSessions: string[];
  archivedSessions: string[];
};
export type DesktopEnv = { httpProxy: string; noProxy: string; caCerts: string };

export const H = {
  currentProfile: "",
  // Process-level base (one per process, dynamically reloaded with activeProfile)
  agentDir: "",
  // Placeholder until applyProfile() finishes; RPC handlers only run after that.
  authStorage: undefined as unknown as AuthStorage,
  modelRegistry: undefined as any,
  settings: undefined as any,
  // OMP login flow (the default entry for adding providers) in-flight flag and prompt relay table
  loginInFlight: false,
  loginAbort: null as AbortController | null,
  // Desktop env proxy/certs (desktop-env.json under agentDir)
  desktopEnvPath: "",
  desktopEnvFilePresent: false,
  desktopEnv: { httpProxy: "", noProxy: "", caCerts: "" } as DesktopEnv,
  // Desktop project manifest
  desktopProjectsPath: "",
  desktopProjects: { allProjects: [], removedProjects: [], expandedProjects: [], pinnedSessions: [], archivedSessions: [] } as DesktopProjects,
  // Process-wide hold controlling whether connectToServer uses the shared OMP daemon or localMcpHost()
  sharedMcpHold: null as { set(enabled: boolean): void; release(): void } | null,
  // Model catalog (refreshed with profile / login / start-stop)
  availableModels: [] as any[], // chat-only pool: sessions, enable/disable scoping, composer menu
  allModels: [] as any[], // all kinds incl. keyless local runners: settings catalog + role assignment
  scopedModels: [] as any[],
  modelOverride: undefined as any,
  cachedProfiles: ["default", "omp-desktop"] as string[],
  // Callback fired when the online model catalog refresh completes (assigned
  // at host.ts startup: pushes a catch-up models frame to the current WS
  // connection; triggered after applyProfile in profile.ts finishes its
  // background refresh)
  onModelsRefreshed: undefined as (() => void) | undefined,
};

// Default thinking level for enabledModels entries of the form "provider/id:thinking"
export const enabledDefaults = new Map<string, string | null>();
// Login flow onPrompt relay table: id -> resolve
export const loginPendingPrompts = new Map<number, (text: string) => void>();

// ---------- WS event stamps and approval bridge (push infrastructure shared by main.ts and domain modules) ----------
// Event stamps: hi = host instance identity (the UI uses it to detect a host
// restart dropping old frames), seq = monotonically increasing event number within the process
export const HOST_INSTANCE_ID = crypto.randomUUID();
let eventSeq = 0;
export function stampEvent<T extends object>(payload: T): T & { hi: string; seq: number } {
  return { ...payload, hi: HOST_INSTANCE_ID, seq: ++eventSeq };
}

/** command_output frame: fan out to every UI attached to the session (for cross-connection output such as the goal controller). */
export function pushCommandOutput(sessionId: string, text: string) {
  const entry = sessions.get(sessionId);
  if (!entry) return;
  const data = JSON.stringify({ type: "command_output", sessionId, text });
  for (const w of entry.uiSockets) w.send(data);
}

/** Withdraw a prompt that never reached the agent and hand its text back to the UI.
 *
 * Two paths land here: an abort_session that beat rpc/prompt's own awaits (the
 * host gate in handlePrompt) and the SDK's pre-dispatch drop hook
 * (setPromptDropped — turn setup lost its generation race with the abort). Both
 * leave the optimistically drawn bubble behind while the session file — and so
 * the tree/fork surfaces — never had the message; nothing else retracts it.
 */
export function pushPromptDropped(
  entry: PoolEntry,
  sessionId: string,
  text: string,
  images?: Array<{ type: "image"; data: string; mimeType: string }>,
) {
  const i = entry.transcript.findLastIndex((t) => t.role === "user" && t.text === text && !t.entryId);
  if (i >= 0) entry.transcript.splice(i, 1);
  entryBus(entry).send(JSON.stringify(stampEvent({ type: "prompt_dropped", sessionId, text, ...(images && images.length > 0 ? { images } : {}) })));
  // A dropped prompt can be the only thing that was keeping the base's
  // isStreaming true (the setup window counts as streaming through
  // #promptInFlightCount) while no agent_start/agent_end ever fires for it.
  // Without this frame the sidebar keeps the pool's stale busy=true forever.
  eachUiWs(pushPoolSnapshot);
}

// Pending approval requests. The whole approval state machine lives in this
// file: entries are created by requestApproval and settled by
// settleApprovalResponse (the approval_response RPC, bottom of this file);
// agent-abort cleanup is requestApproval's AbortSignal listener.
// `onSliderIndex` fires before resolve() so the plan approval flow can read the
// picked execution tier; ordinary approvals never set it.
export const pendingApprovals = new Map<
  string,
  {
    resolve: (v: string | undefined) => void;
    onSliderIndex?: (index: number) => void;
    // Owning session id + which user-dialog family the wait belongs to:
    // the keepalive block-probing toggles read this (keepalive.ts blockState)
    sessionId: string;
    blockKind: "approval" | "ask";
    // Unstamped request frame: kept so a UI that attaches while the dialog is
    // open (remote control joining a session mid-approval) receives its own
    // copy — stamped fresh at every send so each UI's seq stays monotonic
    frame?: Record<string, unknown>;
  }
>();

/**
 * Approval request frame: send approval_request to the UI and wait for
 * approval_response to settle; agent abort (AbortSignal) ends as cancelled.
 *
 * `presentation` carries the plan-approval extras the plain confirm/editor
 * variants do not use: the keep-context row's live token counts, disabled row
 * indices, the execution-model slider, and the editor inline-input flags.
 * Absent for every other approval, so the frame shape is unchanged there.
 * `onSliderIndex` receives the tier the operator picked, delivered just before
 * the promise settles (the plan flow reads it in its own continuation).
 */
export function requestApproval(
  ws: { send(data: string): unknown },
  sessionId: string,
  title: string,
  options: string[],
  signal?: AbortSignal,
  presentation?: {
    keepContextTokens?: { tokens: number; contextWindow: number };
    disabledIndices?: number[];
    slider?: { caption: string; index: number; segments: { label: string; detail: string }[] };
    editable?: boolean;
    editableIndex?: number;
    // Editor variant's inline-input prefill (ask's "Other" free text): the UI
    // seeds the input row with it. Frame field, rides verbatim like the rest.
    prefill?: string;
    // input variant's grey hint. Never a value: the answer rides back separately.
    placeholder?: string;
    // ask round extras (base ExtensionUIDialogOptions): cursor row, marker style,
    // already-checked rows and how many leading rows take the marker.
    initialIndex?: number;
    selectionMarker?: "radio" | "checkbox";
    checkedIndices?: readonly number[];
    markableCount?: number;
    // formDialog variant: the parsed `<form>` the card draws whole.
    form?: unknown;
    // Ask-tool intent metadata (the `i` field stashed off message_start): not
    // a presentation concern, but it rides this verbatim frame-field channel
    // so the ask-dialog frame keeps its exact field set.
    intent?: unknown;
    // Plan-approval payload: the raw plan text plus its title/disk path, read
    // before the proposal turn is aborted. The approval card renders the text
    // above the options; the todo card links to the full file in the right panel.
    plan?: { title: string; path: string; content: string };
  },
  onSliderIndex?: (index: number) => void,
  // Pending-entry family override: the editor/input variants are ask-family
  // dialogs with no options beyond submit/cancel — keepalive's blockState
  // probes the two families through different toggles, so the classification
  // must stay exact.
  blockKind?: "approval" | "ask",
  // Deadline for this wait (automation-run dialogs, the base's ask.timeout).
  // `answer` is what the wait settles with — the ask dialog passes its
  // serialized recommended-option submit; permission approvals leave it out so
  // the wait resolves undefined = deny (the base treats anything but an
  // explicit approval as denied). The deadline also pushes approval_resolved so
  // every attached UI drops the card, which an abort alone does not do.
  // The frame carries it as `expiresAt` (absolute) so the card can count down;
  // the UI never submits on its own — this timer is the only one.
  deadline?: { ms: number; answer?: string },
): Promise<string | undefined> {
  const requestId = crypto.randomUUID();
  const { promise, resolve } = Promise.withResolvers<string | undefined>();
  let timer: Timer | undefined;
  // Presentation fields ride the frame verbatim (slider / disabledIndices /
  // keepContextTokens / editable* / prefill / intent): the UI renders or
  // consumes each when present. They
  // were once hand-picked onto the frame and the slider was missed, so
  // the approval card silently dropped it and execution fell back to the
  // default role tier without the operator seeing a choice.
  const frame: Record<string, unknown> = {
    type: "approval_request",
    sessionId,
    requestId,
    title,
    options,
    ...(presentation ?? {}),
    // Countdown source for the card: absolute so a replayed frame keeps the truth.
    ...(deadline && deadline.ms > 0 ? { expiresAt: Date.now() + deadline.ms } : {}),
  };
  const settle = (v: string | undefined) => {
    clearTimeout(timer);
    pendingApprovals.delete(requestId);
    resolve(v);
  };
  pendingApprovals.set(requestId, {
    resolve: settle,
    onSliderIndex,
    sessionId,
    frame,
    // Ask-family dialogs (the ask tool's select/input/editor/form rounds) pin
    // "ask" via the parameter; every other caller is a permission-family dialog.
    blockKind: blockKind ?? "approval",
  });
  // Agent abort / tool cancel: on AbortSignal, settle the pending request as cancelled (undefined)
  signal?.addEventListener("abort", () => settle(undefined), { once: true });
  ws.send(JSON.stringify(stampEvent(frame)));
  // Counted from presentation (the frame went out), earliest answer wins: a
  // response landing first cancels the deadline inside settle.
  if (deadline && deadline.ms > 0) {
    timer = setTimeout(() => {
      settle(deadline.answer);
      pushApprovalResolved(ws, sessionId, requestId);
    }, deadline.ms);
  }
  return promise;
}

/**
 * Re-show the dialogs still open on another UI to a socket that just loaded the
 * session (remote control joining mid-approval, frontend reload), so it can
 * answer them too. The caller must have pushed session_created and the
 * transcript snapshot first: before the slot exists the frontend has nowhere to
 * put the card, and session_created resets its pendingApprovals list — the old
 * attach-time replay was silently dropped, which is how a pending permission
 * card never reached the remote.
 */
export function replayPendingApprovals(ws: { send(data: string): unknown }, sessionId: string): void {
  for (const pending of pendingApprovals.values()) {
    if (pending.sessionId === sessionId && pending.frame) ws.send(JSON.stringify(stampEvent(pending.frame)));
  }
}

/** approval_resolved fan-out: the request frame is replayed to every UI that attaches
 *  mid-approval (replayPendingApprovals), so the receipt must reach those UIs too — a
 *  card left standing on the other channel answers an already-settled requestId and
 *  fails with "approval not found". The answerer gets its own copy first. */
function pushApprovalResolved(
  ws: { send(data: string): unknown },
  sessionId: string,
  requestId: string,
): void {
  const data = JSON.stringify({ type: "approval_resolved", requestId });
  ws.send(data);
  const entry = sessions.get(sessionId);
  if (!entry) return;
  for (const w of entry.uiSockets) if (w !== ws) w.send(data);
}

/**
 * approval_response RPC body: settle a pending approval/ask wait. Lives beside
 * requestApproval so the approval state machine (pending table + request +
 * settle) stays in one module; the rpc/settings handler table entry is
 * registration only.
 */
export function settleApprovalResponse(
  ws: { send(data: string): unknown },
  msg: { requestId: string; sliderIndex?: number; answer?: unknown },
) {
  const pending = pendingApprovals.get(msg.requestId);
  if (!pending) throw new Error(hostI18n.t("errors.setting.approvalNotFound", { requestId: msg.requestId }));
  // The plan approval slider rides the same response; deliver it before
  // resolve() so the flow's continuation already sees the picked tier.
  if (pending.onSliderIndex && typeof msg.sliderIndex === "number") pending.onSliderIndex(msg.sliderIndex);
  // Plain approvals take the raw string; the ask-dialog variant's stored
  // resolve (session-lifecycle askDialog) parses the serialized
  // ExtensionAskDialogSubmitResult itself, so this stays pass-through.
  pending.resolve(typeof msg.answer === "string" ? msg.answer : undefined);
  pushApprovalResolved(ws, pending.sessionId, msg.requestId);
}

/** Send one session-state frame to the requesting socket AND every other UI attached to the
 *  session. The other channel renders the same composer state (model badge, thinking level,
 *  computer/plan toggles), so a receipt only the requester sees leaves its control stale until
 *  reload. Deduplicated: the requester is usually an attached socket, and receipts that toast
 *  (cycle_model) must not fire twice. */
export function sendSessionState(ws: { send(data: string): unknown }, entry: PoolEntry, data: string): void {
  ws.send(data);
  for (const w of entry.uiSockets) if (w !== ws) w.send(data);
}
