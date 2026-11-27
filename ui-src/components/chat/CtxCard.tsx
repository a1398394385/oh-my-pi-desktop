// Context detail card (a 1:1 port of the ctxRing section from ui/ringpop.js's
// buildCtxCard/buildLimitsSection/mountRingPop/fillCtxCard/fillLimits/initRingpop
// into a React component).
// Interaction rules follow the "ring-pop popcard design spec" in AGENTS.md: a 150ms hover
// timer, a 250ms grace period when leaving toward the card, hover on the card does not close
// it, and data arrival uses "discard on move-away" (store updates while the card is closed
// do not rebuild it; the next hover re-requests).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAppStore } from "../../store/index";
import { fmtTokens } from "../../store/utils";
import { placeMenu } from "../../shell";
import { fmtLimitWindow, limitTone } from "../../lib/limits";
import type { LimitWindow } from "../../lib/limits";
import { t } from "../../i18n";

/** setTimeout handle (DOM and Node environments return different types; unified alias) */
type TimerHandle = ReturnType<typeof setTimeout>;

// Provider limits response shape (S.ctxLimits)
interface CtxLimits {
  label?: string;
  unsupported?: boolean;
  status?: string;
  windows?: LimitWindow[];
  balance?: { amount?: number | null; currency?: string } | null; // host always sends the field; null = no balance section
}

// Quota section (ported from the former buildLimitsSection): the popcard keeps the
// cx-sec/lx-* structure of the old ring-pop
function LimitsSection({ limits, noDiv }: { limits: CtxLimits; noDiv?: boolean }) {
  const windows = limits.windows ?? [];
  const balance = limits.balance;
  let body;
  if (limits.unsupported) {
    body = t("chat.providerNoLimits");
  } else if (limits.status === "notConfigured") {
    body = t("chat.providerNoCredentials");
  } else if (!windows.length && !balance) {
    body = t("chat.limitsUnavailable");
  } else {
    // Balance-type providers (a metric:'credits' window + balance synthesized host-side)
    // show only the balance number, without progress bars or percentages; providers with
    // percentage windows still render per window
    const pctWindows = windows.filter((w) => w.metric !== "credits");
    if (!pctWindows.length && balance?.amount != null) {
      body = (
        <div className="pt-[8px] text-dim text-[12px]" /* style-token-ignore */>{t("chat.balance", { amount: balance.amount, currency: balance.currency ?? "" })}</div>
      );
    } else if (!pctWindows.length) {
      body = t("chat.limitsUnavailable");
    } else {
      // Quota tiers never wrap on their own and the track minimum is each tier's own
      // max-content, so tiers widen to their label instead of the old auto-fit 104px tracks
      // wrapping the third one. Three tiers still fit one row; four go 2x2 (a single row of
      // four would make the card wider than the tiers need).
      const tiers = pctWindows.slice(0, 4);
      const cols = tiers.length > 3 ? 2 : tiers.length;
      body = (
        <>
          <div
            className="grid gap-[10px]"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(max-content, 1fr))` }}
          >
            {tiers.map((w, i) => {
              const item = fmtLimitWindow(w);
              return (
                <div className="flex flex-col gap-[5px] min-w-0" key={i}>
                  {/* Countdown belongs to the tier title (it names the window), not to the value */}
                  <div className="flex items-center gap-[6px] text-dim text-[11.5px] whitespace-nowrap" /* style-token-ignore */>
                    <span className="truncate">{item.label}</span>
                    {item.resetIn ? <span className="text-faint" /* style-token-ignore */>· {item.resetIn}</span> : null}
                  </div>
                  <div className="text-[15px] font-semibold whitespace-nowrap" /* style-token-ignore */ style={{ color: limitTone(item.remaining) }}>
                    {item.remaining != null ? `${item.remaining}%` : "—"}
                  </div>
                  <div className="lx-bar">
                    <i style={{ width: `${item.remaining != null ? Math.min(100, item.remaining) : 0}%`, background: limitTone(item.remaining) }} />
                  </div>
                </div>
              );
            })}
          </div>
          {balance?.amount != null && (
            <div className="pt-[8px] text-dim text-[12px]" /* style-token-ignore */>{t("chat.balance", { amount: balance.amount, currency: balance.currency ?? "" })}</div>
          )}
        </>
      );
    }
  }
  return (
    <div className={"cx-sec pb-[2px]" + (noDiv ? " no-div" : "")}>
      <div className="flex justify-between items-baseline text-[13.5px] pt-[2px] pb-[10px]" /* style-token-ignore */>
        <b>{t("chat.remainingQuota")}</b>
        <span className="text-faint text-[11.5px]" /* style-token-ignore */>{limits.label ?? ""}</span>
      </div>
      <div className="min-w-[268px]">{body}</div>
    </div>
  );
}

// Cache-warming runtime snapshot (keepalive_status reply). Local contract mirror: frames.ts is
// host-owned; this pins only the wire shape the section reads
interface KaStatus {
  sessionId: string;
  enabled: boolean; // global switch on AND extension injected at creation; false = no section
  active: boolean; // armed at the last report (contract completeness; not displayed)
  probes: number;
  hits: number;
  misses: number;
  errors: number;
  savedUsd: number;
  spendUsd: number;
  nextProbeAt: number | null; // ms epoch; null = nothing scheduled (paused / never armed)
}

// Probe money is sub-cent by nature (cache-read priced): keep the "$0.0012" shape under a
// cent, two decimals above
const fmtKaUsd = (v: number) => (v === 0 ? "$0" : "$" + v.toFixed(v < 0.01 ? 4 : 2));

// Next-probe countdown: recomputes every second while mounted (the popcard is hover-transient,
// so the interval lives and dies with the open section); a due probe clamps at 00:00
function KaNextCell({ at }: { at: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.round((at - now) / 1000));
  return <>{`${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`}</>;
}

// Cache-warming section (keepalive_status reply): same cx-sec structure as the quota
// section — the header right side carries hits/misses (the same slot as the quota
// section's provider label), and the body is a 4-cell grid: probes / next / spend / saved.
// Rendered only after the reply lands with enabled=true — while in flight nothing occupies
// space (the card's discard-on-move-away policy); a session without warming gets no section
function KaSection({ ka, noDiv }: { ka: KaStatus; noDiv?: boolean }) {
  return (
    <div className={"cx-sec ka-sec pb-[2px]" + (noDiv ? " no-div" : "")}>
      <div className="flex justify-between items-baseline text-[13.5px] pt-[2px] pb-[10px]" /* style-token-ignore */>
        <b>{t("chat.kaTitle")}</b>
        <span className="text-faint text-[11.5px]" /* style-token-ignore */>{t("chat.kaHitsMisses", { hits: ka.hits, misses: ka.misses })}</span>
      </div>
      <div className="grid grid-cols-4 gap-[10px] min-w-[300px]" /* style-token-ignore */>
        <div className="flex flex-col gap-[5px] min-w-0">
          <div className="text-dim text-[11.5px] whitespace-nowrap" /* style-token-ignore */>{t("chat.kaProbesLabel")}</div>
          <div className="text-[15px] font-semibold whitespace-nowrap" /* style-token-ignore */>{ka.probes}</div>
        </div>
        <div className="flex flex-col gap-[5px] min-w-0">
          <div className="text-dim text-[11.5px] whitespace-nowrap" /* style-token-ignore */>{t("chat.kaNextLabel")}</div>
          <div className="text-[15px] font-semibold whitespace-nowrap" /* style-token-ignore */>
            {ka.nextProbeAt == null ? t("chat.kaPaused") : <KaNextCell at={ka.nextProbeAt} />}
          </div>
        </div>
        <div className="flex flex-col gap-[5px] min-w-0">
          <div className="text-dim text-[11.5px] whitespace-nowrap" /* style-token-ignore */>{t("chat.kaSpendLabel")}</div>
          <div className="text-[15px] font-semibold whitespace-nowrap" /* style-token-ignore */>{fmtKaUsd(ka.spendUsd)}</div>
        </div>
        <div className="flex flex-col gap-[5px] min-w-0">
          <div className="text-dim text-[11.5px] whitespace-nowrap" /* style-token-ignore */>{t("chat.kaSavedLabel")}</div>
          <div className="text-[15px] font-semibold whitespace-nowrap" /* style-token-ignore */>{fmtKaUsd(ka.savedUsd)}</div>
        </div>
      </div>
    </div>
  );
}

// Composition row dot colors, one entry per row in the order the rows are built
// below. Single-direction hue ramp (cyan -> magenta, top to bottom) defined in
// ui/css/global/context-card.css as --ctx-1..--ctx-6 on .ring-pop. Related rows
// share a step so the dot reads as "which group"; the ACP pair is the exception —
// the compressed zone gets --ctx-6, a muted twin of the active zone's --ctx-5, so
// folded summaries and live messages are distinguishable at a glance.
const ROW_DOT_COLORS = [
  "var(--ctx-1)", // system prompt
  "var(--ctx-1)", // skills
  "var(--ctx-2)", // repo rules
  "var(--ctx-2)", // memory
  "var(--ctx-3)", // other
  "var(--ctx-4)", // system tools
  "var(--ctx-4)", // MCP tools
  "var(--ctx-6)", // messages [compressed zone] — muted twin of the active zone
  "var(--ctx-5)", // messages [active zone]
];

// Context detail composition (S.ctxDetail.breakdown): constrains only the fields this component reads
interface CtxBreakdown {
  usedTokens: number;
  contextWindow: number;
  /** MCP schema tokens carried in the request's tools array (tools.commands off). */
  mcpToolsTokens?: number;
  /** Host split of the MCP cost in prompt text: inlined docs, block 0. */
  mcpPromptTokens?: number;
  /** Host split of the MCP cost in prompt text: the tool-command catalog, blocks 1+. */
  mcpContextTokens?: number;
  systemToolsTokens: number;
  systemPromptTokens: number;
  skillsTokens: number;
  messagesTokens: number;
  systemContextTokens: number;
  /** <repo-rules> (AGENTS.md / CLAUDE.md) tokens: SDK instructionFilesTokens or host fallback split. */
  repoRulesTokens?: number;
  /** Host-side split of systemContextTokens: the memory guidance block. */
  memoryTokens?: number;
  /** Remainder of systemContextTokens after host-split regions. */
  otherTokens?: number;
  /**
   * ACP dual-zone split (see ContextBreakdown in types/frames.ts): present only while ACP
   * compaction is active on the session and its runtime has projected a request. Then the
   * messages row splits into the compressed zone and the active zone.
   */
  acp?: { zoneTokens: number; activeTokens: number };
}

export default function CtxCard({ anchor }: { anchor: HTMLElement | null }) {
  const ctxDetail = useAppStore((s) => s.ctxDetail); // response arrival triggers redraw (while the card is open)
  const ctxLimits = useAppStore((s) => s.ctxLimits);
  const keepaliveStatus = useAppStore((s) => s.keepaliveStatus);
  const acpOn = useAppStore((s) => s.hostSettings?.acpEnabled === true);
  const cur = useAppStore((s) => (s.activePath ? s.openSessions.get(s.activePath) : undefined));
  const [open, setOpen] = useState(false);
  const [noModel, setNoModel] = useState(false); // no session and no model picked in the composer: the card shows "no model available"
  const [compactBusy, setCompactBusy] = useState(false); // compact button pending (the response is finalized by existing core logic)
  const popRef = useRef<HTMLDivElement | null>(null); // popcard DOM (portaled to body; needed for positioning and grace-period checks)
  const enterTimer = useRef<TimerHandle | undefined>(undefined); // ring hover timer (150ms; pop only after dwelling long enough)
  const leaveTimer = useRef<TimerHandle | undefined>(undefined); // ring→card gap grace timer (250ms; no close while moving toward the card)

  // Close the card: discard on move-away — the DOM unmounts, leftover transient data is
  // cleared and re-requested on the next hover
  const dismiss = () => {
    clearTimeout(leaveTimer.current);
    setOpen(false);
  };

  // Anchor (ctxRing) hover wiring: controlled rendering, events attach to the span without
  // touching ctxRing's internal svg structure.
  // Depends on the anchor element itself (not the ref object): the ring renders only after
  // session data is ready, so bind once the element is at hand — otherwise reading
  // current=null once at mount means no listener ever (hover popcard breaks)
  useEffect(() => {
    const el = anchor;
    if (!el) return;
    const onEnter = () => {
      const st = useAppStore.getState();
      const s = st.activePath ? st.openSessions.get(st.activePath) : undefined;
      clearTimeout(enterTimer.current);
      clearTimeout(leaveTimer.current);
      setNoModel(false);
      setCompactBusy(false);
      // 150ms hover timer: a quick pass-through does not disturb; leaving early cancels
      enterTimer.current = setTimeout(() => {
        // Clear the popcard's transient data (discard on move-away): last time's leftovers
        // are not shown; after results arrive the store fills them in (silent write, no bump).
        // keepaliveStatus is keyed per session: drop only this session's snapshot, others stay
        useAppStore.setState((st) => {
          if (!s) return { ctxDetail: null, ctxLimits: null };
          const next = { ...st.keepaliveStatus };
          delete next[s.sessionId];
          return { ctxDetail: null, ctxLimits: null, keepaliveStatus: next };
        });
        setOpen(true);
        if (s) {
          st.send({ type: "get_context_detail", sessionId: s.sessionId });
          st.send({ type: "get_limits", sessionId: s.sessionId });
          st.send({ type: "get_keepalive_status", sessionId: s.sessionId });
        } else {
          // Popping outside a session is allowed: no context detail, only the quota of the
          // provider of the model currently selected in the composer
          // The model id is in "provider/model" format (host modelsPayload); take the first segment
          const prov = st.newSessionModel ? st.newSessionModel.split("/")[0] : "";
          if (prov) st.send({ type: "get_limits", provider: prov });
          else setNoModel(true);
        }
      }, 150);
    };
    const onLeave = (e: MouseEvent) => {
      clearTimeout(enterTimer.current);
      const pop = popRef.current;
      if (pop?.contains(e.relatedTarget as Node | null)) return; // moved straight into the card; its own mouseleave closes it
      clearTimeout(leaveTimer.current);
      // Grace period only when leaving upward toward the card area (7px ring↔card gap;
      // relatedTarget may be null mid-way); leaving sideways/downward retracts immediately
      const r = el.getBoundingClientRect();
      const pr = pop?.getBoundingClientRect();
      const towardCard = !!pr && e.clientY <= r.top + 2 && e.clientX >= pr.left - 12 && e.clientX <= pr.right + 12;
      if (!towardCard) {
        dismiss();
        return;
      }
      leaveTimer.current = setTimeout(() => {
        if (popRef.current && !popRef.current.matches(":hover")) dismiss();
      }, 250);
    };
    el.addEventListener("mouseenter", onEnter);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      clearTimeout(enterTimer.current);
      clearTimeout(leaveTimer.current);
      el.removeEventListener("mouseenter", onEnter);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, [anchor]);

  // Positioning: the popcard appears right above the ring, bottom edge 7px from the ring
  // top, horizontally center-aligned, inset 8px inside the viewport;
  // visual coordinates go through placeMenu which divides by zoomLevel (fixed + zoom
  // double-scaling pitfall).
  // No deps: runs on every render — content height changes after data-arrival redraws need
  // repositioning (equivalent to placeRingPop inside the old mountRingPop)
  useLayoutEffect(() => {
    if (!open) return;
    const pop = popRef.current;
    const el = anchor;
    if (!pop || !el) return;
    const r = el.getBoundingClientRect();
    placeMenu(pop, 0, 0); // apply zoom first so the rect below reads visual (zoomed) size
    const pr = pop.getBoundingClientRect();
    const w = pr.width;
    const h = pr.height;
    const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), window.innerWidth - w - 8);
    const top = Math.max(r.top - h - 7, 8);
    placeMenu(pop, left, top);
  });

  if (!open) return null; // discard on move-away: nothing renders while closed; store arrivals do not rebuild it

  // breakdown is the expansion of the core's getContextBreakdown (frames.ts annotates the
  // shape per SDK): narrowed to the fields this component reads; missing keys are undefined
  // at runtime, and the presentation layer's existing fallback semantics stay unchanged
  const b = (ctxDetail?.breakdown ?? null) as CtxBreakdown | null;
  const limits: CtxLimits | null = (ctxLimits ?? null) as CtxLimits | null;
  // Warming snapshot consumed through the local contract; the current session's entry only
  // (a mid-flight reply for another session lands under its own key) — enabled=false renders nothing
  const ka = (cur ? keepaliveStatus[cur.sessionId] : undefined) as KaStatus | undefined;
  const kaThis = ka && ka.enabled ? ka : null;
  // Compact-context entry: shown only when the session is non-empty and usage > 0; disabled
  // while streaming (races with the running turn). Hidden while ACP owns the context: a base
  // compaction writes a boundary into the journal and degrades ACP for good (spec §5.3).
  // Compacting is non-destructive, so it runs directly without a confirm; pending is set on
  // click, and the response toast / messages frames are finalized by existing store logic
  const canCompact = !acpOn && !!cur && cur.items.length > 0 && !!b && b.usedTokens > 0;

  return createPortal(
    <div
      className="ring-pop"
      ref={popRef}
      onMouseEnter={() => clearTimeout(leaveTimer.current)} // entering the card cancels the grace-period close
      onMouseLeave={dismiss} // leaving the card (not hovering its area anymore) closes directly
    >
      {b ? (
        <>
          <div className="flex justify-between items-center text-ui-md mb-[10px]">
            <b>{t("chat.context")}</b>
            {/* Right-side numbers match the category rows below: value | percentage, bar-separated, right-aligned */}
          <span className="cx-total">
              <span className="cx-val">{fmtTokens(b.usedTokens)}</span>
              <i className="cx-sep" />
              <span className="cx-pct">{((b.usedTokens / b.contextWindow) * 100).toFixed(1)}%</span>
            </span>
          </div>
          {/* Composition rows in the physical prompt order: system text blocks
              first (the cache prefix), then the tools array, with the conversation
              tail last. MCP tools = every shape the MCP cost takes: wire schema
              carried in the tools array (tools.xdev off), plus the prompt-side
              splits — inlined `## mcp__x` docs (block 0) and the `xd://mcp__x`
              device catalog (blocks 1+) — which are subtracted from the
              system-prompt / other rows they were counted in; Repo rules = the
              <repo-rules> region (AGENTS.md / CLAUDE.md) and Memory = the tagged
              <memories>/<mental_models> blocks plus the read-path guidance block,
              both split out of the system-context block by the host; Other = the
              remaining system context injection (workstation, <critical>, MCP
              instructions, …) */}
          {(() => {
            const mcpTools = b.mcpToolsTokens ?? 0;
            const mcpPrompt = b.mcpPromptTokens ?? 0;
            const mcpContext = b.mcpContextTokens ?? 0;
            const mcpTokens = mcpTools + mcpPrompt + mcpContext;
            const pct = (v: number) => (b.usedTokens > 0 ? ((v / b.usedTokens) * 100).toFixed(1) : "0.0") + "%";
            // Absent host split (older frame, or a prompt carrying neither region):
            // keep the rows at 0 and leave Other as the untouched bucket.
            const repoRules = b.repoRulesTokens ?? 0;
            const memory = b.memoryTokens ?? 0;
            const other = b.otherTokens ?? b.systemContextTokens;
            // ACP sessions carry two zones instead of one messages block: the compressed
            // zone (folded summaries) and the active zone. The request sends both, so the
            // card splits the row along them; without the split the single row stands.
            const lastRows: [string, number][] = b.acp
              ? [
                  [t("chat.ctxMessagesZone"), b.acp.zoneTokens],
                  [t("chat.ctxMessagesActive"), b.acp.activeTokens],
                ]
              : [[t("chat.ctxMessages"), b.messagesTokens]];
            const rows: [string, number][] = [
              [t("chat.ctxSystemPrompt"), Math.max(0, b.systemPromptTokens - mcpPrompt)],
              [t("chat.ctxSkills"), b.skillsTokens],
              [t("chat.ctxRepoRules"), repoRules],
              [t("chat.ctxMemory"), memory],
              [t("chat.ctxOther"), Math.max(0, other)],
              [t("chat.ctxSystemTools"), Math.max(0, b.systemToolsTokens - mcpTools)],
              [t("chat.ctxMcpTools"), mcpTokens],
              ...lastRows,
            ];
            // The bar above the rows is the same list laid end to end: rows sum to
            // usedTokens exactly (the MCP/context splits cancel out), so segment
            // widths as shares of the window fill precisely the old single-fill width.
            const seg = (v: number) => `${((v / b.contextWindow) * 100).toFixed(2)}%`;
            return (
              <>
                <div className="cx-bar">
                  {rows.map(([label, v], i) => (
                    <i key={label} style={{ width: seg(v), background: ROW_DOT_COLORS[i] }} />
                  ))}
                </div>
                {rows.map(([label, v], i) => (
                  <div className="cx-row" key={label}>
                    <span className="dot" style={{ background: ROW_DOT_COLORS[i] }} />
                    <span>{label}</span>
                    <span className="cx-val">{fmtTokens(v)}</span>
                    <i className="cx-sep" />
                    <span className="cx-pct">{pct(v)}</span>
                  </div>
                ))}
              </>
            );
          })()}
        </>
      ) : null}
      {limits ? <LimitsSection limits={limits} noDiv={!b} /> : null}
      {kaThis ? <KaSection ka={kaThis} noDiv={!b && !limits} /> : null}
      {canCompact && (
        <div className="mt-[10px] pt-[10px] border-t border-line-soft">
          <button
            className={"cx-compact-btn" + (compactBusy ? " busy" : "")}
            disabled={!!cur.streaming || compactBusy}
            onClick={() => {
              if (compactBusy) return;
              setCompactBusy(true);
              useAppStore.getState().send({ type: "compact_session", sessionId: cur.sessionId });
            }}
          >
            {compactBusy ? t("chat.compacting") : t("chat.compactContext")}
          </button>
        </div>
      )}
      {/* Empty states: no model provider shows "no model available"; detail response arrived
          but has no composition/limits shows "no data"; otherwise wait for the response */}
      {!b && !limits ? (noModel ? t("chat.noModelAvailable") : ctxDetail ? t("chat.ctxNoData") : t("common.loading")) : null}
    </div>,
    document.body,
  );
}
