// Session-entry discriminated union + the openSessions container + shape types for the global store S.
// Entry fields follow what components/chat/items.tsx actually reads at its per-role dispatch
// (pending steer bubbles, merged-group pseudo entries); on-wire shape is anchored to the wire
// contract's TranscriptItem (host/wire/payloads.ts, landed by the messages frame);
// meta/err are frontend-local entries (pushed by store.ts, never through the host).
// Mutable expansion flags (expanded/branching/cmdExpanded/diffExpanded/readExpanded etc.)
// are written in place onto entry objects by components (reference-stable, preserved across full redraws),
// hence all declared optional and writable.

import type {
  ContextDetailFrame,
  FileMatch,
  GoalState,
  KeepaliveStatusFrame,
  LimitsResultFrame,
  LoginPromptFrame,
  McpServerTestedFrame,
  ModelCatalogEntry,
  ModelRoleEntry,
  AllProviderEntry,
  AssetFileFrame,
  PromptAttachment,
  ProviderLimitsResultFrame,
  ProviderAccountsFrame,
  QueuedMessage,
  SessionStatsPayload,
  SettingsPayload,
  SlashCommand,
  TodoPhase,
  TurnUsage,
  UsageStats,
  AgentAssetsPayload,
  DiskSessionRow,
  ApprovalMode,
  AdvisorNote,
  AdvisorSeverity,
  RunChangeFile,
} from "./frames";
export type { AdvisorNote, AdvisorSeverity };
// SchemaDef is the authoritative shape of settings schema entries (aligned with SETTINGS_SCHEMA), defined in settings/placement.ts
import type { SchemaDef } from "./settings";

// ---------- Tool args/details (points read by items.tsx via util.ts predicates; field list merged from P2-C chat-types.ts) ----------

/** Structured questions parameter of the ask tool (read by ApprovalCard / question rows);
    id is the ask-dialog correlation key echoed back in the merged answer (wire-required, optional
    locally for tool-args rows the host builds without ids) */
export interface AskQuestion {
  id?: string;
  question?: string;
  multi?: boolean;
  header?: string;
  recommended?: number;
  options?: { label?: string; description?: string }[];
}

/** Tool args: parameter JSON passed through by host tool frames. Only fields this repo actually reads
    are constrained (typed per the host protocol); other keys pass through as unknown via the index signature */
export interface ToolArgs {
  path?: string; // device-group check (isDeviceEvent → args?.path)
  files?: string[];
  command?: string;
  pattern?: string;
  // device-call JSON string (parsed at runtime by deviceCmd), shape not fixed
  content?: unknown;
  op?: string;
  name?: string;
  application?: string;
  args?: unknown[];
  text?: string;
  task?: string;
  i?: string;
  query?: string;
  memory?: string;
  id?: string;
  action?: string;
  program?: string;
  file?: string;
  line?: number;
  repo?: string;
  title?: string;
  pr?: string;
  symbol?: string;
  new_name?: string;
  memories?: { content?: string }[];
  questions?: (AskQuestion | null)[];
  [key: string]: unknown;
}

/** Tool reply details: host structured data. Only fields this repo actually reads are constrained; the rest pass through */
export interface ToolDetails {
  isDirectory?: boolean; // read-group check (isReadEvent → details?.isDirectory)
  resolvedPath?: string; // read by parts.tsx openReadFileInSidebar
  displayContent?: {
    // read by parts.tsx openReadFileInSidebar (excerpt content shown inline on read rows)
    text?: string;
    startLine?: number;
    lineNumbers?: number[] | null;
  };
  shownRange?: { start: number; end: number }; // truncated read: lines actually shown (meta.truncation.shownRange via the host)
  summary?: { lines: number; elidedSpans?: number; elidedLines?: number }; // summarized read: shown line count with elided spans
  async?: { state?: string; jobId?: string; type?: string }; // auto-backgrounded tool call: job liveness ("Backgrounded as job" bash/eval rows; bgTaskCount / BgCmdPage)
  cwd?: string; // directory a bash/shell/eval call actually ran in (differs from the session cwd when the call passes `cwd` or hoists a leading `cd`)
  // xd:// device dispatch wrapper: the tool's own details arrive under .inner
  xdev?: { tool?: string; mode?: string; inner?: { automation?: { id: string; title: string } } };
  [key: string]: unknown;
}

// ---------- Session-entry discriminated union ----------

/** User message (items.tsx dispatch reads text; pending === "steer" collects bubbles awaiting consumption) */
export interface UserItem {
  role: "user";
  text: string;
  pending?: string | null; // "steer" = sent mid-stream, awaiting consumption (landed by store.ts)
  steerDone?: boolean; // consumed-done marker (written by store.ts)
  entryId?: string; // persisted entry id (fork targeting for branch_session; host TranscriptItem.entryId)
  images?: Array<{ type: "image"; data: string; mimeType: string }>;
  attachments?: string[]; // absolute paths of the @file mentions the base auto-read for this prompt
  automation?: { id: string; title: string }; // scheduler delivery into this session (not typed input)
  ts?: number; // send time (ms): the persisted entry's timestamp, Date.now() for the optimistic bubble
}

/** Assistant message (items.tsx dispatch reads text; junk placeholders are not rendered) */
export interface AssistantItem {
  role: "assistant";
  text: string;
  entryId?: string; // tail fork anchor of the output (backfilled from host turn_end.assistantEntryId)
  endMs?: number; // end timestamp of this turn
  branching?: boolean; // fork request in flight (written in place by TurnActs)
  streaming?: boolean; // generating (written in place by components)
  turnFinal?: boolean; // turn ended stopReason "stop": a delivered output (store lifts it out of the sealed loop group)
  changes?: RunChangeFile[]; // files this run changed (host run_changes frame, tail item only)
  ts?: number; // reply timestamp + block index: how an extension re-draw addresses this row
  block?: number;
}

/** Thinking row (items.tsx dispatch reads item.thinking || item.text) */
export interface ThinkingItem {
  role: "thinking";
  text: string;
  thinking?: string; // thinking body (preferred when separate from text)
  expandable?: boolean; // expandable (has a full thinking block)
  expanded?: boolean; // expanded state (written in place by components)
  streaming?: boolean; // thinking in progress (written in place by store.ts: thinking_delta locates its accumulation target via this)
}

/** Tool row (items.tsx dispatch passes the whole entry to ToolRow; merged-group pseudo entries carry { role:"tool", text, name?, group }) */
export interface ToolItem {
  role: "tool";
  text: string;
  name?: string; // merged-group pseudo entries tag "read"/"device"/"cmd" for ToolRow's toolKind dispatch
  toolCallId?: string;
  args?: ToolArgs;
  intent?: string; // model-written `i` intent (stripped from args by the agent loop); the wait row's only "parameter"
  files?: string[];
  details?: ToolDetails;
  group?: ChatItem[]; // member entries collected by a merged group (changes/reads/terminal/device) (all tool entries at runtime)
  output?: string;
  added?: number;
  removed?: number;
  running?: boolean; // executing (landed by store.ts: set by tool frames, reset by tool_update; clearRunningTools as fallback)
  todo?: { content?: string; total?: number; done?: number };
  diffContent?: string;
  streamText?: string; // a `write` body received while its args still stream (host tool_args); cleared when the call settles
  streamDiff?: { path?: string; diff?: string; error?: string }; // an `edit` diff received while its args still stream (host tool_preview, whole frame replaced); cleared when the call settles
  replies?: string[]; // `out://` mid-call replies (host tool_update.replies), cumulative; rendered in the card body
  streaming?: boolean; // executing (written in place by components)
  cmdExpanded?: boolean; // terminal output expanded (written in place by components)
  diffExpanded?: boolean; // diff expanded (written in place by components)
  readExpanded?: boolean; // read content expanded (written in place by components)

}

/** Loop group (items.tsx dispatch passes the whole entry to LoopGroup; collects this turn's process entries) */
export interface LoopItem {
  role: "loop";
  text: string;
  items?: ChatItem[]; // this turn's process (thinking/tool/intermediate assistant)
  collapsed?: boolean; // collapsed by default; expanded state toggled by the frontend
  durationSec?: number | null;
  usage?: TurnUsage | null;
}

/** Advisor advice batch (role "advisor"): one delivered customType "advisor" message. Its
    stream position is the injection point; blocking notes render inline there, the rest
    collect into the turn's closing advisor card. */
export interface AdvisorItem {
  role: "advisor";
  text: string; // always "" on the wire (the payload is `notes`)
  notes: AdvisorNote[];
  entryId?: string;
}

/** Local bash row (! prefix; items.tsx dispatch renders BashRow) */
export interface BashItem {
  role: "bash";
  text: string;
  output?: string; // output text (after truncation)
  running?: boolean; // between bash_start and bash_done
  exitCode?: number | null;
  cancelled?: boolean;
  timedOut?: boolean;
  truncated?: boolean;
  excludeFromContext?: boolean; // !! prefix
  error?: string | null; // execution failure message
}

/** Centered text row (items.tsx dispatch reads text; frontend-local entry, never through the host) */
export interface MetaItem {
  role: "meta";
  text: string;
}

/** Phase separator row (items.tsx dispatch reads text; compact/handoff/rename) */
export interface PhaseItem {
  role: "phase";
  text: string;
  phase?: "start" | "done"; // start only comes from transient frames; everything replayed from disk is done
  command?: string; // compact/handoff/rename: start and done rows are matched and absorbed by this
}

/** Error row (items.tsx dispatch fallback branch reads text; frontend-local entry, never through the host.
    role "error" matches the value landed by the store.ts error frame; SessionRow also detects the session error state by this) */
export interface ErrItem {
  role: "error";
  text: string;
}

/** TTSR rule-injection notice (items.tsx routes it to TtsrRow; host emits it from the base
    `ttsr_triggered` event and replays `ttsr_injection` entries without descriptions) */
export interface TtsrItem {
  role: "ttsr";
  text: string; // rule names joined: the collapsed row's readout
  rules: { name: string; description?: string }[];
  expanded?: boolean; // body expand state (written in place by TtsrRow)
}

/** Session-entry discriminated union (discriminated by role literals; consumed branch by branch by items.tsx appendItem) */
export type ChatItem =
  | UserItem
  | AssistantItem
  | ThinkingItem
  | ToolItem
  | LoopItem
  | BashItem
  | MetaItem
  | PhaseItem
  | ErrItem
  | AdvisorItem
  | TtsrItem;

/** Compatibility alias: the pre-union entry type name still used by the store and components (ChatItem is the canonical name) */
export type SessionItem = ChatItem;

/** Message rail ticks (each railEntries.push site in items.tsx; MsgRail locates DOM nodes by key) */
export interface RailEntry {
  key: string; // same origin as the data-fk anchor
  role: string; // "user" | "assistant" | "thinking" | "tool" | "meta" | "bash" | "err"
  text: string;
}

// ---------- openSessions container ----------

/** Plan-mode deliverable carried on the approval frame (and remembered on the
    session as `planResult`): the todo card's output row and the right panel's
    file view both render from it. */
export interface PlanOutput {
  title: string;
  path: string; // on-disk path of the local:// plan file (display only; content rides inline)
  content: string; // raw plan text
}

/** Inline emphasis a form span keeps (mirror of pi-tui html-form/parse FormSpan). */
export interface AskFormSpan {
  text: string;
  style?: "code" | "strong" | "em";
}

/** Radio group (`multi: false`), checkbox group (`multi: true`) or `<select>`. */
export interface AskFormChoiceField {
  kind: "choice";
  name: string;
  multi: boolean;
  select: boolean;
  /** The UI adds a free-text "Other" answer for radio/checkbox groups of 2+ options. */
  other: boolean;
  label: AskFormSpan[];
  options: { value: string; label: AskFormSpan[]; checked: boolean; disabled: boolean }[];
  required: boolean;
}

/** A single-line `<input>` (`multiline: false`) or a `<textarea>`. */
export interface AskFormTextField {
  kind: "text";
  name: string;
  type: string;
  multiline: boolean;
  label: AskFormSpan[];
  value: string;
  placeholder: string;
  required: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  rows: number;
}

export type AskFormField = AskFormChoiceField | AskFormTextField;

/** Renderable unit of a section, in document order. */
export type AskFormBlock =
  | { kind: "text"; spans: AskFormSpan[]; heading: boolean }
  | { kind: "list"; items: AskFormSpan[][]; ordered: boolean }
  | { kind: "pre"; text: string }
  | { kind: "table"; rows: AskFormSpan[][][]; headerRows: number }
  | { kind: "image"; src: string; alt: string }
  | { kind: "svg"; markup: string; alt: string }
  | { kind: "field"; field: AskFormField; optionsEnd?: number };

/** The base's parsed `HtmlForm` exactly as the host ships it (no HTML reaches the UI). */
export interface AskFormWire {
  sections: { title: AskFormSpan[]; blocks: AskFormBlock[]; fieldset: boolean }[];
  fields: AskFormField[];
  hidden: [name: string, value: string][];
}

/** Pending approval landed by the approval_request frame handler (store/wsHandlers/stream.ts); consumed by ApprovalCard */
export interface PendingApproval {
  requestId: string;
  title: string;
  options: string[]; // editor/plan variants use stable ids (submit/cancel/plan:execute/plan:compact/plan:keep/plan:refine/plan:save-quit)
  // Raw plan text + title + on-disk path (plan variant only): the approval card
  // renders the plan body above the options.
  plan?: PlanOutput;
  // Live context usage for the plan-approval keep-context row (raw numbers; the
  // UI localizes the "Approve and keep context (~44k / 1m)" label).
  keepContextTokens?: { tokens: number; contextWindow: number };
  // Row indices the operator may not pick (plan approval disables keep-context
  // once the context is nearly full).
  disabledIndices?: number[];
  // Execution-model tier slider rendered above the plan options; the picked
  // index travels back in the approval_response `sliderIndex` field.
  slider?: { caption: string; index: number; segments: { label: string; detail: string }[] };
  sliderIndex?: number;
  editable: boolean;
  editableIndex?: number; // index of the editable input row within options (editor-variant protocol field)
  prefill: string;
  // input variant: grey hint text; never a value (the answer rides back separately)
  placeholder?: string;
  // Ask round extras (18.20 select): cursor row, marker style on the leading
  // `markableCount` options, and which rows are already checked. Without them a
  // multi-select toggles blind.
  initialIndex?: number;
  selectionMarker?: "radio" | "checkbox";
  checkedIndices?: readonly number[];
  markableCount?: number;
  // formDialog variant (18.20 uiCtx.formDialog): the model's `<form>` parsed by
  // the host; AskFormCard draws it whole and submits every answer at once.
  form?: AskFormWire;
  // The ask tool's `i` intent (captured by the host from tool_execution_start),
  // rendered as an intent chip above the dialog body
  intent?: string;
  // Absolute epoch ms of the dialog deadline (ask.timeout): the host submits the
  // form's defaults when it elapses, so the card counts down and disappears on
  // approval_resolved instead of submitting anything itself.
  expiresAt?: number;
  answer: string | null; // user's chosen answer; null = pending
}

/** Subagent tool-call row (accumulated by the subagent_event handler in store/wsHandlers/stream.ts) */
export interface SubagentToolCall {
  name: string;
  args?: unknown;
  intent?: string; // model-written `i`, forwarded on the subagent event (same as ToolItem.intent)
  files?: string[];
  toolCallId?: string;
  running: boolean;
  added?: number;
  removed?: number;
  todo?: unknown;
  output?: string;
  details?: unknown;
  diffContent?: string;
  at?: number; // frontend arrival timestamp (Recent activity clock)
}

/** Subagent aggregated usage (landed by the subagent_progress handler in store/wsHandlers/stream.ts) */
export interface SubagentUsage {
  cost?: number;
  durationMs?: number;
  requests?: number;
  toolCount?: number;
  tokens?: Record<string, number>; // host normalizes the base's plain cumulative number to { total }
  outputTokens?: number; // generated output tokens (host-counted from child turn_end events)
  genMs?: number; // summed per-request generation duration behind outputTokens
  contextTokens?: number;
  contextWindow?: number;
  completionPercent?: number; // base progress.completionPercent: live self-estimate of completion (0–100)
  currentTool?: string;
  currentToolIntent?: string; // `i` of the running call (base progress.currentToolIntent)
  currentToolArgs?: unknown;
  currentToolStartMs?: number;
  lastIntent?: string;
  resolvedModel?: string;
  modelRole?: string; // base progress.modelRole: pre-expansion role alias (e.g. "smol"); resolvedModel stays concrete
  resolvedThinkingLevel?: string;
  recentTools?: unknown[];
}

/** Subagent runtime state (landed by subagent_lifecycle + accumulated by progress/event, store/wsHandlers/stream.ts) */
export interface SubagentState {
  agent: string;
  description: string;
  status: string;
  name?: string;
  parent?: string;
  registeredAt?: number;
  sessionFile?: string | null; // child transcript file (Lineage/Output path)
  readOnly?: boolean; // child session_init.readOnly, host-recovered (Agent Hub Changes line)
  advisor?: boolean; // advisor transcript (__advisor stem), host-derived like the TUI registry kind
  task?: string; // latest task text from progress frames (fallback when lifecycle description is empty)
  text: string; // accumulated subagent text deltas
  tools: SubagentToolCall[];
  streaming: boolean;
  result?: string; // submitted report, landed from terminal lifecycle frames (Result section; undefined while running)
  error?: string; // failure reason of the terminal run (provider/request error text); cleared by a wake re-run
  usage?: SubagentUsage;
}

/** An opened session (openSessions container value; created by store.ts openSessions.set(msg.path, {...}),
    later fields are written at runtime by frame handling / component interaction, not necessarily present at creation) */
export interface OpenSession {
  sessionId: string;
  cwd: string;
  items: ChatItem[];
  pendingApprovals?: PendingApproval[];
  planResult?: PlanOutput | null; // most recent plan-mode deliverable (updated on each plan approval request; the todo card's output row reads it)
  assistantDraft: string;
  streaming: boolean;
  turnStartAt?: number | null;
  turnItemStart?: number | null; // entry start index of this turn (used by sealRunItems)
  workingText?: string | null; // activity indicator text (busy / thinking / intent)
  subagents: Map<string, SubagentState>;
  model: string | null;
  thinking: string;
  isGit: boolean;
  todos: TodoPhase[];
  goal?: GoalState | null; // set by the goal frame
  planMode?: boolean; // set by the plan_mode frame
  computerMode?: boolean; // set by the computer_mode frame
  advisorMode?: boolean; // set by the advisor_mode frame (header eye toggle)
  queued?: QueuedMessage[]; // landed from the queued frame's followUp
  steering?: QueuedMessage[]; // landed from the queued frame's steering
  externalWrite?: boolean; // the host detected writes from an external process
  /** Resume substitution (session_model push after session_created): the persisted
      model no longer resolves and the session runs on another one. */
  modelFallback?: { from: string; to: string } | null;
  /** `<from>\n<to>` of the pair the user closed: the same pair never re-opens the notice. */
  modelFallbackDismissed?: string | null;
  autoResolved?: string; // effective resolved value when the thinking_level frame has configured === "auto"
  ctx?: { tokens: number; window: number; percent: number }; // landed from the context frame
  stats?: SessionStatsPayload; // landed from the session_stats frame
  title?: string | null; // session title (from session_title_changed, or carried in at creation)
  isSubagent?: boolean;
  parentPath?: string;
  /** Set when the host spawned this session for an automation (background slot; sidebar clock badge source) */
  automation?: { id: string; title: string };
  /** Connection epoch this slot was mounted on. A closed socket's per-entry subscription dies with
      it (host detaches on close), so a slot below the store's current epoch is stale: activating it
      must remount through load_session instead of showing a view that receives no frames. */
  connEpoch?: number;
  /** Latest base notice (UI-only, never persisted): a transient banner in the below-dock slot,
      Lives on the session, not in the global toast, so a background session's notice never
      bleeds into the session on screen. */
  notice?: { level: "info" | "warning" | "error"; message: string; seq: number } | null;
  // Composer predictions (host/prediction.ts): ghost candidates for the next message, most
  // likely first; absent/empty = none. predictionOpen is the alternatives list (Tab again).
  prediction?: string[] | null;
  predictionOpen?: boolean;
}

/** openSessions container: key = session file path (store.ts openSessions; LRU cap of 8) */
export type OpenSessions = Map<string, OpenSession>;

// ---------- Global store S ----------

/** file_view file-page view state (completed by the store from file_content frame replies; constructed in place by FilePage/parts.tsx).
    Not a subset of FileContentFrame: frontend-local state (reqRange/image/full) mixes with frame fields, hence declared standalone */
export interface FileViewState {
  path: string;
  text?: string; // content read so far (excerpt or full file)
  error?: string | null; // read failure message
  startLine: number; // full-file line number of the first line of text
  lineNumbers: (number | null)[] | null; // excerpt line-number list (for line-number highlighting; null elements = hole lines omitted by the tool); null for a full file
  full?: boolean; // already the full file (set by a file_content reply)
  reqRange: [number, number] | null; // requested line range (parsed from the path:59-123 selector)
  image?: boolean; // image preview branch (read_image replies go through rightState.imageContent)
  mdPreview?: boolean; // markdown render mode picked in the more menu; undefined = default by extension
}

/** Memory file state (memory_file frame; status: idle/loading/done/error) */
export interface MemoryDetailState {
  base: string | null;
  files: string[] | null;
  rollouts: string[];
  active: { name: string; rollout: boolean } | null;
  status: string;
  content: string;
  error: string | null;
}

/** Legacy flat shape of the store state (the live type is the AppStore slice composition in
    store/index.ts; store.ts only re-exports this one) */
export interface AppState {
  activePath: string | null;
  selectedSubagent: string | null;
  ws: WebSocket | null;
  pendingCreate: boolean;
  hostSettings: SettingsPayload | null;
  settingsSchema: Record<string, SchemaDef> | null; // SettingsSchemaFrame["schema"]; entry shape matches SETTINGS_SCHEMA
  modelCatalog: ModelCatalogEntry[];
  selectedProvider: string | null;
  mpAddView: boolean;
  mpRolesView: boolean;
  mpCycleView: boolean; // ctrl+p quick-switch cycle-order editor (left-column subpage under model roles)
  modelRoles: ModelRoleEntry[] | null;
  mpDetailProv: AllProviderEntry | null; // current provider on the provider detail page (written by card clicks)
  allProvidersCache: AllProviderEntry[] | null;
  loginBusy: boolean;
  agentAssets: AgentAssetsPayload | null;
  usageStats: UsageStats | null;
  isCreatingNew: boolean;
  newSessionProject: string;
  newSessionBranch: string;
  newSessionBranches: string[]; // landed from the git_branches frame's branches (branch picker on the new-session page; list of branch names)
  newSessionDetached: boolean; // HEAD is not on a branch; newSessionBranch then carries the short oid
  newSessionIsGit: boolean;
  newSessionModel: string;
  newSessionThinking: string;
  defaultModelCfg: string | null; // landed from the models frame's defaultModel
  defaultThinkingCfg: string | null; // landed from the models frame's defaultThinking
  newSessionDirty: boolean;
  newSessionWorktree: boolean; // one-shot intent: first send starts the session in a managed worktree copy
  worktreeSessionCreating: boolean; // worktree_create_session → create_session in flight (double-send guard + waiting state)
  pendingNewPrompt: { text: string; files: PromptAttachment[] } | null;
  pendingNewBash: { command: string; excludeFromContext: boolean } | null;
  pendingFiles: (PromptAttachment & { id: number })[]; // composer attachment chips (carry a frontend-local id, stripped on send)
  fileSeq: number;
  viewMode: string; // "project" | … (sidebar view)
  isProjectManageMode: boolean;
  allProjects: string[];
  removedProjects: string[];
  defaultWorkspace: string; // app-owned backing dir for "work without a project"
  archivedSessions: (DiskSessionRow & { cwd: string })[];
  animateGdKids: boolean;
  animateThinkBody: boolean;
  animateSubKids?: boolean; // subagent detail entrance-animation flag (attached at runtime, SubagentPage only)
  todoCollapsed: boolean;
  gitViewMode: string; // "tree" | … (right-panel Git Diff view)
  selectedFile: string | null;
  fileView: FileViewState | null;
  fileViewPending: string | null; // file path with a request in flight
  briefDiffPending: string | null; // inline-diff path with a request in flight
  rightTab: string | null;
  zoomLevel: number;
  approvalMode: ApprovalMode;
  loginReqId: number;
  evtHost: string | null; // host process instance id (ready.hi / stamped event .hi); a change means the host restarted
  // ---- UI state added in the React port (previously scattered across DOM classes / local variables) ----
  connected: boolean;
  connText: string;
  bootSplash: boolean; // full-window boot veil until the first session_list frame (see UiSlice)
  toastMsg: string | null; // current toast text (null = hidden)
  toastErr: boolean; // true = error toast (red icon + --err tinted border)
  unloadedPaths: Set<string>; // sessions showing the pool-eviction notice on their sidebar row (cleared after 1s)
  composerSetSignal: { text: string; images: unknown[] | null; seq: number } | null; // signal to fill the composer externally (fork backfill / queued-message editing)
  findOpen: boolean; // in-session find bar open state (kept in sync by FindBar; guard before Esc interrupts generation)
  menuSignal: { name: string; seq: number } | null; // signal to open the composer menu externally (shortcut Alt+M)
  draftHasContent: boolean; // whether the composer has a draft (synced on every Composer render, used for the Esc double-confirm)
  escArmedUntil: number; // deadline of the Esc double-confirm window (> now = the send button shows a cancel icon)
  // ---- Composer sigil completion state ----
  commands: SlashCommand[] | null; // slash command list of the current session (null = not fetched yet, the popover shows loading)
  commandsSessionId: string | null; // session id the list belongs to; invalidated on session switch
  mentionReqSeq: number; // list_files request counter (reqId generator, frontend-incremented)
  mentionResult: { reqId: number; matches: FileMatch[] } | null; // latest @ candidates response; stale as soon as the reqId no longer matches
  sidebarCollapsed: boolean;
  rightCollapsed: boolean;
  mainViewMode: "chat" | "tree"; // main-area view mode (message stream vs session entry tree)
  // ---- Settings center ----
  settingsOpen: boolean; // fullscreen overlay open state
  settingsPage: string; // current settings page id
  providerLimits: ProviderLimitsResultFrame | null;
  providerAccounts: ProviderAccountsFrame | null;
  loginBanner: string | null; // OMP login progress banner text
  loginPromptData: LoginPromptFrame | null; // login_prompt paste-code dialog data
  assetFile: AssetFileFrame | null; // asset_file reply (skills/agents editors filter by kind)
  assetFileSaved: { kind: string; at: number } | null; // landed from asset_file_saved (reference change drives the "saved" indicator)
  assetSaved: { kind: string; at: number } | null; // same as above, consumed by the agents page
  assetErr: { kind: string; message: string; at: number } | null; // landed when the error frame carries kind
  mcpTestResults: Record<string, Omit<McpServerTestedFrame, "type" | "name"> & { ts: number }>; // per-server MCP test results: name -> { status, error?, log?, ts }
  memoryDetail: MemoryDetailState; // landed from the memory_file frame
  // ---- ringpop popover transient data (hover context-ring detail card; discard-on-leave, cleared and re-requested on the next hover) ----
  ctxDetail: ContextDetailFrame | null;
  ctxLimits: LimitsResultFrame | null;
  /** Standalone context viewer overlay target (see UiSlice); null = closed. */
  contextViewer: { sessionId: string; sessionName: string } | null;
  /** Topbar refresh-icon bump counter for the viewer (see UiSlice). */
  contextViewerRefreshSeq: number;
  keepaliveStatus: Record<string, KeepaliveStatusFrame>; // per pool session id
}
