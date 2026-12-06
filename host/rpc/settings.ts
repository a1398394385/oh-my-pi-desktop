// Settings domain RPC: base settings read/write, experimental switches
// (acp/sessionContext/hooks/plugins/skills), desktop env (proxy/certs),
// profile switching, approval mode and approval responses, plan-mode toggle.
// Moved over from the main.ts message dispatch (third slice).
import path from "node:path";
import fs from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { lookupSetting } from "../bootstrap.ts";
import { logger } from "@oh-my-pi/pi-utils";
import { listPhysicalDisplays, reconcileComputerDisplay } from "../computer-display.ts";
import { setAdvisorMode } from "../advisor-mode.ts";
import { createDesktopSession } from "@oh-my-pi/pi-natives/desktop";
import type { DesktopSession } from "@oh-my-pi/pi-natives";
import { H, sessions, eachUiWs, settleApprovalResponse, type DesktopEnv } from "../state.ts";
import { rebuildScopedModels } from "../models.ts";
import { settingsFrame, modelsFrame, pushSettings } from "../frames.ts";
import {
  writeAcpEnabled,
  writeAutomationAgentEnabled,
  writeAutomationDialogTimeouts,
  writeSessionContextEnabled,
  applyProfile,
  applySleepPrevention,
  applyDesktopEnv,
} from "../profile.ts";
import { readDesktopSection, writeDesktopSection } from "../desktop-json.ts";
import { listAgentAssets } from "../assets.ts";
import { writeHooksEnabled, writePluginsEnabled } from "../plugin-assets.ts";
import { writeKeepaliveEnabled, writeKeepaliveConfig } from "../keepalive-config.ts";
import { writeAutoReviewEnabled, writeSmartModeOffered } from "../auto-review.ts";
import { writeKimiAutoThinking } from "../kimi-thinking.ts";
import { TITLE_REFRESH_PROMPTS_OPTIONS, writeBranchTitles, writeSessionTitleRefresh, writeSessionTitleRefreshPrompts } from "../titles.ts";
import { AUTO_ARCHIVE_RETENTION_DAYS, readAutoArchiveConfig, writeAutoArchiveConfig } from "../auto-archive.ts";
import { triggerAutoArchiveSweep } from "../auto-archive-sweep.ts";
import { setPlanMode } from "../plan.ts";
import { setComputerMode, pushComputerMode, writeComputerProvider, writeComputerDefaultEnabled, warmKimiCu } from "../computer-mode.ts";
import { writeAdvisorDefaultEnabled } from "../advisor-mode.ts";
import { dispatchFromToolEnd } from "../plan-approve.ts";
import { writeUiLocale, writeUiPrefs } from "../ui-config.ts";
import { writeExternalBrowserEnabled } from "../browser-config.ts";
import { syncProxyFetch } from "../proxy-fetch.ts";
import { hostI18n, initHostI18n } from "../i18n/host.ts";
import { handleListSessions } from "./session";
import type { RpcHandler } from "./types";
import { openExternal } from "../open-external.ts";
import { getFileOpenTargets, openInEditor, SYSTEM_DEFAULT_ID } from "../editors.ts";
import { settingsGet, settingsSet, settingsSchemaRecord } from "../settings-compat.ts";
import { safeStderr } from "../stderr.ts";

export const settingsHandlers: Record<string, RpcHandler> = {
  get_settings(ws) {
    // A read: reply to the asker only (write receipts below broadcast instead)
    ws.send(JSON.stringify({ type: "settings", settings: settingsFrame() }));
  },
  get_settings_schema(ws) {
    ws.send(JSON.stringify({ type: "settings_schema", schema: settingsSchemaRecord() }));
  },
  async reload_settings(ws) {
    // Local config files may have been hand-edited: reload from disk (model settings only) and push the new model list
    try {
      await H.settings.reloadFromDisk();
      H.sharedMcpHold?.set(settingsGet(H.settings, "mcp.shared") !== false);
      rebuildScopedModels();
      ws.send(JSON.stringify(modelsFrame()));
      // settingsFrame, not settingsSnapshot: the UI replaces hostSettings wholesale, and the
      // bare snapshot lacks every host-side projection (remote/uiConfig/plugins/…), so a
      // reload would silently drop remote.mobileStatsBar and flip the phone stats bar off.
      pushSettings();
    } catch (err) {
      safeStderr(hostI18n.t("errors.setting.reloadFailed", { detail: String(err) }));
    }
  },
  async set_setting(ws, msg) {
    const key = String(msg.key ?? "");
    let value = msg.value;
    const def = lookupSetting(key);
    if (!def) throw new Error(hostI18n.t("errors.unknownSetting", { key }));
    const t = def.type;
    if (t === "number") {
      if ((key === "compaction.thresholdPercent" || key === "compaction.thresholdTokens") && value === "default") {
        value = -1;
      } else if (typeof value === "string") {
        const n = Number(value);
        if (Number.isFinite(n)) value = n;
      }
    }
    if (t === "boolean") {
      if (typeof value !== "boolean") throw new Error(hostI18n.t("errors.setting.mustBeBoolean", { key }));
    } else if (t === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(hostI18n.t("errors.setting.mustBeNumber", { key }));
    } else if (t === "string") {
      if (typeof value !== "string") throw new Error(hostI18n.t("errors.setting.mustBeString", { key }));
    } else if (t === "enum") {
      if (!def.enumValues?.includes(value)) throw new Error(hostI18n.t("errors.setting.mustBeOneOf", { key, values: def.enumValues?.join("/") ?? "" }));
    } else if (t === "array") {
      if (!Array.isArray(value)) throw new Error(hostI18n.t("errors.setting.mustBeArray", { key }));
      const d = def.default;
      if (Array.isArray(d) && d.every((x) => typeof x === "string") && d.length > 0 && !value.every((x) => typeof x === "string"))
        throw new Error(hostI18n.t("errors.setting.arrayItemString", { key }));
    } else if (t === "record") {
      if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(hostI18n.t("errors.setting.mustBeObject", { key }));
    }
    // Per-key extra validation: ask.timeout must be non-negative
    if (key === "ask.timeout" && (typeof value !== "number" || value < 0)) throw new Error(hostI18n.t("errors.setting.askTimeoutNonNegative"));
    // Voice gate: enabling dictation requires the resolved STT model to be
    // fully cached — otherwise the first push-to-talk would stall on a
    // multi-hundred-MB download the settings page was meant to preflight
    if (key === "stt.enabled" && value === true) {
      const { isDictationModelReady } = await import("../voice.ts");
      if (!(await isDictationModelReady())) throw new Error(hostI18n.t("errors.sttModelNotReady"));
    }
    settingsSet(H.settings, key, value);
    if (key === "mcp.shared") H.sharedMcpHold?.set(Boolean(value));
    // Post-write side effect: sleep prevention must apply to the process immediately
    if (key === "power.sleepPrevention") applySleepPrevention(value);
    // Post-write side effect: closing the computer-use master gate force-kills
    // every live session's per-session opt-in (the pinned overlay in
    // session-lifecycle blocks parent forwarding, so an explicit sweep is needed)
    if (key === "computer.enabled" && value !== true) {
      const gate = lookupSetting("computer.enabled");
      if (gate)
        for (const [sid, entry] of sessions.entries()) {
          entry.session.settings.writeValue(gate, false, "override");
          pushComputerMode(ws, sid, entry); // force-close every live opt-in: the composer button must go dark
        }
    }
    // Model-related keys: rebuild the scoped catalog and push a models frame
    const isModelKey = ["enabledModels", "enabledProviders", "disabledProviders", "modelRoleStorage", "modelTags", "modelProviderOrder", "cycleOrder"].includes(key);
    if (isModelKey) rebuildScopedModels();
    await H.settings.flush();
    // Computer-use display pick: remember which physical monitor this id names.
    // The id itself is a Win32 handle that dies with the boot, so the pick is
    // recorded by EDID name + geometry and re-resolved on the next boot
    // (host/computer-display.ts).
    if (key === "computer.display") await reconcileComputerDisplay();
    if (isModelKey) ws.send(JSON.stringify(modelsFrame()));
    pushSettings();
    // Worktree merge mode changes the project list shape (repoGroups): every sidebar
    // and welcome picker has to rebuild from a fresh session_list frame.
    if (key === "session.worktreeScope") {
      const { refreshAllSessionLists } = await import("./session.ts");
      await refreshAllSessionLists(ws);
    }
  },
  async list_displays(ws) {
    // Enumerate physical displays through the natives desktop adapter for the
    // computer-control display dropdown (read-only; failures degrade to an
    // empty list + error). Same enumeration the boot-time reconciliation uses.
    // The capture-permission label is read before enumeration: with Screen
    // Recording denied listDisplays itself throws, and the page still needs the
    // label to offer the System Settings shortcut.
    let capturePermission = "unavailable";
    let session: DesktopSession | null = null;
    try {
      session = createDesktopSession({});
      capturePermission = String(session.capabilities.capturePermission ?? "unavailable");
    } finally {
      await session?.close().catch(() => {});
    }
    const { displays, error } = await listPhysicalDisplays();
    ws.send(JSON.stringify({ type: "displays", displays, error, capturePermission }));
  },
  open_screen_recording_settings(_ws) {
    // The macOS Screen Recording grant lives in System Settings → Privacy &
    // Security → Screen Recording and can only be made there: the TCC preflight
    // is non-prompting, so the app cannot ask for it itself. Other platforms
    // have no equivalent pane (their capture labels follow display enumeration).
    if (process.platform !== "darwin") return;
    openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture");
  },
  set_locale(_ws, msg) {
    // UI locale switch, fire-and-forget per the frame protocol (the frontend
    // re-sends its persisted language on every ws open): persist to the ui
    // section of omp-desktop.json, then apply to the host i18n instance
    const lang = msg.lang;
    if (lang !== "zh-CN" && lang !== "en") throw new Error(hostI18n.t("errors.setting.invalidLocale", { lang }));
    writeUiLocale(lang);
    initHostI18n(lang);
  },
  set_ui_prefs(ws, msg) {
    // Desktop-owned appearance settings (theme/motion/prefs): merge-write the
    // ui section of omp-desktop.json, then ack with a fresh settings frame —
    // the frame's uiConfig is read back from disk, so the frontend reconciles
    // its localStorage cache against what actually landed (stale-cache guard)
    writeUiPrefs({ theme: msg.theme, motion: msg.motion, prefs: msg.prefs });
    pushSettings();
  },
  set_external_browser(ws, msg) {
    // Desktop-owned browser routing switch: persists browser.external in
    // omp-desktop.json and applies it to the base settings immediately — off
    // pins browser.relay/browser.cdpUrl to "no external browser" on the runtime
    // override layer (config.yml is never rewritten, so flipping the switch
    // back on restores the user's own external routes), on clears the override
    // so those routes apply again. A fresh settings frame carries the state the
    // base actually ended up with, so the frontend reconciles against it.
    writeExternalBrowserEnabled(!!msg.enabled);
    pushSettings();
  },
  async set_acp_enabled(ws, msg) {
    // Experimental features page switch: writes acp.enabled in
    // omp-desktop.json (affects only sessions created afterwards — the tool
    // surface and context extension are injected in createSessionCore and
    // cannot be hot-swapped into already-open sessions)
    await writeAcpEnabled(!!msg.enabled);
    pushSettings();
  },
  async set_acp_config(ws, msg) {
    // Experimental features page: update the acp config section of omp-desktop.json
    const patch = (msg.config && typeof msg.config === "object" ? msg.config : {}) as Record<string, unknown>;
    writeDesktopSection("acp", { ...readDesktopSection("acp"), ...patch });
    pushSettings();
  },
  async set_session_context_enabled(ws, msg) {
    // Experimental features page switch: writes sessionContext.enabled in omp-desktop.json (same as above; affects only sessions created afterwards)
    await writeSessionContextEnabled(!!msg.enabled);
    pushSettings();
  },
  async set_automation_agent_enabled(ws, msg) {
    // Automations section switch (pg-agents): writes automations.agentTools in
    // omp-desktop.json. Gates the automations_list / automations_manage tools at
    // session creation, so already-open sessions keep whatever surface they got.
    await writeAutomationAgentEnabled(!!msg.enabled);
    pushSettings();
  },
  async set_automation_dialog_timeouts(ws, msg) {
    // Automations settings page deadlines: writes automations.askTimeoutSec /
    // approvalTimeoutSec in omp-desktop.json. Read at dispatch, so the next run
    // of any automation picks them up. Non-negative integers only — a negative
    // or non-numeric value would otherwise read back as the 300s default and
    // silently contradict what the page just showed.
    const askSec = msg?.askSec;
    const approvalSec = msg?.approvalSec;
    if (
      typeof askSec !== "number" ||
      typeof approvalSec !== "number" ||
      !Number.isFinite(askSec) ||
      !Number.isFinite(approvalSec) ||
      askSec < 0 ||
      approvalSec < 0
    ) {
      throw new Error(hostI18n.t("errors.setting.automationTimeoutNonNegative"));
    }
    await writeAutomationDialogTimeouts({ askSec: Math.floor(askSec), approvalSec: Math.floor(approvalSec) });
    pushSettings();
  },
  async set_keepalive_enabled(ws, msg) {
    // Experimental features page switch: writes keepalive.enabled in
    // omp-desktop.json (affects only sessions created afterwards; probe
    // parameters live in the keepalive section's other fields, per-profile)
    writeKeepaliveEnabled(!!msg.enabled);
    pushSettings();
  },
  async set_keepalive_config(ws, msg) {
    // Experimental features page parameters: read-merge-write the keepalive
    // section of omp-desktop.json (duration/USD fields accept "8m"/"$1.5"
    // strings; invalid values skip the field. Extension instances of open
    // sessions never re-read disk — writes affect only sessions created
    // afterwards)
    writeKeepaliveConfig((msg.config && typeof msg.config === "object" ? msg.config : {}) as Record<string, unknown>);
    pushSettings();
  },
  async set_kimi_auto_thinking(ws, msg) {
    // Services page switch (pg-services): writes kimi.autoThinking in omp-desktop.json —
    // whether Kimi models are offered the `auto` thinking level. Takes effect
    // on the next thinking-level pick/session create (existing sessions keep
    // their configured level; Kimi + auto + off pins to `high`).
    writeKimiAutoThinking(!!msg.enabled);
    pushSettings();
  },
  async set_auto_review(ws, msg) {
    // Two independent switches live in omp-desktop.json's autoReview section:
    // `offer` = the experimental page's "offer the smart-approval mode" toggle
    // (menu row only), `enabled` = the LLM gate itself, written by the mode menu
    // when the row is picked or any plain mode replaces it.
    if (typeof msg.offer === "boolean") {
      writeSmartModeOffered(msg.offer);
      // Withdrawing the row must also withdraw the gate it encodes; otherwise
      // the session sits in a mode no menu row represents.
      if (!msg.offer) writeAutoReviewEnabled(false);
    }
    if (typeof msg.enabled === "boolean") writeAutoReviewEnabled(msg.enabled);
    pushSettings();
  },
  async set_session_title_refresh(ws, msg) {
    // Settings-page rows: `enabled` writes sessionTitles.refresh (general page
    // switch — the agent_end hook reads it live, so it applies to the next turn
    // of every open session), `prompts` writes sessionTitles.refreshPrompts (the
    // "check every N turns" dropdown). Each staleness check is one judge call;
    // only a stale title adds a tiny-model generation.
    if (typeof msg.enabled === "boolean") writeSessionTitleRefresh(msg.enabled);
    if (typeof msg.prompts === "number" && (TITLE_REFRESH_PROMPTS_OPTIONS as readonly number[]).includes(msg.prompts)) {
      writeSessionTitleRefreshPrompts(msg.prompts);
    }
    pushSettings();
  },
  async set_branch_titles(ws, msg) {
    // Settings-page switch (interaction page, session titles group): writes
    // sessionTitles.branchTitles — journal each
    // title on the active branch (appendCustomEntry) and mirror the branch's own
    // title into the header on branch switch. Also switches the header write source
    // to "user", without which the base would refuse the second switch.
    writeBranchTitles(msg.enabled === true);
    pushSettings();
  },
  async set_auto_archive(ws, msg) {
    // Auto-archive page switches: write the autoArchive section in omp-desktop.json
    // (enabled + retentionDays). The scan re-reads the section on every tick, so
    // both fields apply without a restart; enabling it also scans immediately.
    const patch: { enabled?: boolean; retentionDays?: number } = {};
    if (typeof msg.enabled === "boolean") patch.enabled = msg.enabled;
    if (msg.retentionDays !== undefined) {
      const days = Number(msg.retentionDays);
      if (!(AUTO_ARCHIVE_RETENTION_DAYS as readonly number[]).includes(days)) {
        throw new Error(hostI18n.t("errors.setting.mustBeOneOf", { key: "retentionDays", values: AUTO_ARCHIVE_RETENTION_DAYS.join("/") }));
      }
      patch.retentionDays = days;
    }
    const before = readAutoArchiveConfig();
    const next = writeAutoArchiveConfig(patch);
    pushSettings();
    // Flipping the switch on is an explicit "file the stale ones now"; the
    // hourly tick alone would leave the user waiting up to an hour.
    if (!before.enabled && next.enabled) triggerAutoArchiveSweep();
  },
  async set_hooks_enabled(ws, msg) {
    // Hooks master switch: writes hooks.enabled in omp-desktop.json (affects only sessions created afterwards)
    await writeHooksEnabled(!!msg.enabled);
    pushSettings();
    ws.send(JSON.stringify({ type: "agent_assets", assets: await listAgentAssets() }));
  },
  async set_plugins_enabled(ws, msg) {
    // Plugins master switch: writes plugins.enabled in omp-desktop.json (affects only sessions created afterwards)
    await writePluginsEnabled(!!msg.enabled);
    pushSettings();
    ws.send(JSON.stringify({ type: "agent_assets", assets: await listAgentAssets() }));
  },
  async set_skills_enabled(ws, msg) {
    // Skills master switch: writes skills.enabled to the base settings.json (consumed by every getGroup("skills") load site)
    settingsSet(H.settings, "skills.enabled", !!msg.enabled);
    await H.settings.flush();
    pushSettings();
    ws.send(JSON.stringify({ type: "agent_assets", assets: await listAgentAssets() }));
  },
  async set_desktop_env(ws, msg) {
    const next: DesktopEnv = {
      httpProxy: String(msg.httpProxy ?? "").trim(),
      noProxy: String(msg.noProxy ?? "").trim(),
      caCerts: String(msg.caCerts ?? "").trim(),
    };
    await writeFile(H.desktopEnvPath, JSON.stringify(next, null, 2));
    H.desktopEnv = next;
    H.desktopEnvFilePresent = true;
    applyDesktopEnv(next);
    syncProxyFetch();
    // restartHint is a receipt for the requesting (local) end only; the snapshot itself must
    // still reach the other channel, whose copy would otherwise stay frozen
    pushSettings();
    ws.send(JSON.stringify({ type: "settings", settings: settingsFrame(), restartHint: true })); // fan-out: requester-only — restart toast belongs to the channel that wrote it (pushSettings above already broadcast the snapshot)
  },
  async switch_profile(ws, msg) {
    const p = String(msg.profile ?? "").trim();
    if (!p) throw new Error(hostI18n.t("errors.setting.profileEmpty"));
    await applyProfile(p);
    pushSettings();
    ws.send(JSON.stringify(modelsFrame()));
    await handleListSessions(ws);
    // Asset scan failure must stay observable: swallowing it here silently
    // strands the settings pages on a stale asset list (A5)
    let assets;
    try {
      assets = await listAgentAssets();
    } catch (err) {
      safeStderr(`[host] switch_profile agent assets scan failed: ${err instanceof Error ? err.message : String(err)}\n`);
    }
    if (assets) ws.send(JSON.stringify({ type: "agent_assets", assets }));
    ws.send(JSON.stringify({ type: "profile_switched", profile: H.currentProfile }));
  },
  set_approval_mode(ws, msg) {
    const mode = msg.mode;
    // The base owns the mode list (18.12.3 added always-ask-cached): validate against the
    // registry so a new base mode needs no desktop change.
    const approvalMode = lookupSetting("tools.approvalMode");
    const allowed = approvalMode?.enumValues;
    if (!approvalMode || !allowed?.includes(mode)) {
      throw new Error(hostI18n.t("errors.setting.invalidApprovalMode", { mode }));
    }
    // Resolved at execute time: no session rebuild needed, effective on the next tool call (applies to all sessions — settings are process-wide shared)
    H.settings.writeValue(approvalMode, mode, "override");
    // Process-wide: the other channel's permission pill must flip with this one
    eachUiWs((w) => w.send(JSON.stringify({ type: "approval_mode", mode })));
  },
  set_plan_mode(ws, msg) {
    // Plan-mode toggle: entered from the permission-mode menu in the UI, exited via the "Plan" button right of the permission pill
    const entry = sessions.get(msg.sessionId);
    if (!entry) throw new Error(hostI18n.t("errors.session.notFound", { sessionId: msg.sessionId }));
    setPlanMode(ws, msg.sessionId, entry, msg.enabled === true);
  },
  async set_computer_mode(ws, msg) {
    // Computer-use toggle: the screen-icon button in the composer (per-session opt-in; the settings-page master gate is checked inside). Provider-aware: default drives the builtin eval prelude, kimi mounts the kimi-cu MCP server into this session's tool surface mid-session.
    const entry = sessions.get(msg.sessionId);
    if (!entry) throw new Error(hostI18n.t("errors.session.notFound", { sessionId: msg.sessionId }));
    await setComputerMode(ws, msg.sessionId, entry, msg.enabled === true);
  },
  set_advisor_mode(ws, msg) {
    // Advisor toggle: the header eye button (per-session advisor.enabled overlay; the
    // base's /advisor on|off writes the same layer). Runtime-op class like
    // set_computer_mode / set_plan_mode — not on the remote write denylist.
    const entry = sessions.get(msg.sessionId);
    if (!entry) throw new Error(hostI18n.t("errors.session.notFound", { sessionId: msg.sessionId }));
    setAdvisorMode(ws, msg.sessionId, entry, msg.enabled === true);
  },
  set_computer_provider(ws, msg) {
    // Desktop-owned computer-use provider pick (omp-desktop.json computer.provider):
    // "default" keeps the builtin flow; "kimi" reroutes the composer screen-icon
    // toggle to the builtin kimi-cu MCP server (mcp-builtin.ts, never in
    // mcp.json). Affects only subsequent toggles — live sessions keep whatever
    // they already mounted. Picking kimi warms the shared connection pool.
    const provider = msg.provider === "kimi" ? "kimi" : "default";
    writeComputerProvider(provider);
    warmKimiCu();
    pushSettings();
  },
  set_computer_default(ws, msg) {
    // Desktop-owned "default on" switch (omp-desktop.json computer.defaultEnabled):
    // fresh sessions start with computer use enabled. Spawn-time read only, so no
    // live session is touched — the settings frame below just echoes the new value.
    writeComputerDefaultEnabled(msg.enabled === true);
    pushSettings();
  },
  set_advisor_default(ws, msg) {
    // Desktop-owned "default on" switch (omp-desktop.json advisor.defaultEnabled):
    // fresh sessions start with the advisor running while the base's global
    // advisor.enabled master gate is open. Spawn-time read only — live sessions keep
    // whatever the header eye / /advisor left them in; the frame echoes the new value.
    writeAdvisorDefaultEnabled(msg.enabled === true);
    pushSettings();
  },
  /**
   * Smoke-only: replay a `write` to xd://propose so the plan-approval card can
   * be exercised without a model. Gated on OMP_PLAN_APPROVE_SMOKE=1, which only
   * the smoke script sets; without it the frame is a no-op, so a real build can
   * never be driven down the approval path by a stray client.
   */
  smoke_plan_propose(ws, msg) {
    if (process.env.OMP_PLAN_APPROVE_SMOKE !== "1") return;
    const entry = sessions.get(msg.sessionId);
    if (!entry) throw new Error(hostI18n.t("errors.session.notFound", { sessionId: msg.sessionId }));
    dispatchFromToolEnd(ws, msg.sessionId, entry, "bash", {
      details: {
        toolCommands: [
          {
            tool: "propose",
            mode: "execute",
            exitCode: 0,
            args: { title: String(msg.title ?? "smoke") },
            inner: { planFilePath: String(msg.planFilePath), title: String(msg.title ?? "smoke"), planExists: true },
          },
        ],
      },
    });
  },
  approval_response(ws, msg) {
    // Settle logic lives beside requestApproval in state.ts (A11): the approval
    // state machine (pending table + request + settle) has one module boundary;
    // this entry is registration only.
    settleApprovalResponse(ws, msg);
  },
  ui_error(_ws, msg) {
    // Frontend uncaught-error reporting (WKWebView has no console). Two outlets:
    // the base logger's rotating file (the only sink that survives in a packaged
    // app — its stderr has no terminal to write to) and stderr for the dev terminal.
    const message = String(msg.message ?? "");
    logger.warn(`[ui] ${message}`, { source: "ui" });
    safeStderr(`[ui] ${message}\n`);
  },
  async open_folder(_ws, msg) {
    const raw = String(msg.path ?? "");
    if (raw) {
      try {
        if (!fs.existsSync(raw)) await mkdir(raw, { recursive: true });
        openExternal(raw);
      } catch {}
    }
  },
  async open_with(_ws, msg) {
    // Right-panel file menu: unknown editor / missing path / failed launch throw, the error frame toasts.
    // The virtual default entry is a shell launch, which belongs here (editors.ts is the app allow-list).
    const editorId = String(msg.editorId ?? "");
    const target = String(msg.path ?? "");
    if (editorId === SYSTEM_DEFAULT_ID) {
      openExternal(target);
      return;
    }
    await openInEditor(editorId, target);
  },
  async list_open_apps(ws, msg) {
    // Per-path open-with list: macOS asks Launch Services each time, so the path travels with the request
    const path = String(msg.path ?? "");
    ws.send(JSON.stringify({ type: "open_apps", path, apps: path ? await getFileOpenTargets(path) : [] }));
  },
};
