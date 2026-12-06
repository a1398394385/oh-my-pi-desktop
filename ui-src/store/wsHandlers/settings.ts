// Settings-center data-domain frames: login flow, providers and quotas, asset/memory/MCP editor
// replies, composer sigil candidates (slash command list / @ file matches).
import { useAppStore } from "../index";
import { t } from "../../i18n";
import type { ManualProbeCatalogMatch, McpAssetsPayload, McpAssetStatus } from "../../types/frames";
import type { HandlerSlice } from "./types";

export const settingsHandlers = {
  limits_result(msg) {
    useAppStore.setState((s) => ({ ctxLimits: msg }));
  },
  provider_limits_result(msg) {
    // Stale-response guard: a reply for a provider the user already switched away from is dropped
    if (msg.provider === useAppStore.getState().selectedProvider) {
      useAppStore.setState((s) => ({ providerLimits: msg }));
    }
  },
  provider_accounts(msg) {
    // Models-management page account section: same stale-response guard as providerLimits
    if (msg.provider === useAppStore.getState().selectedProvider) {
      useAppStore.setState((s) => ({ providerAccounts: msg }));
    }
  },
  all_providers(msg) {
    useAppStore.setState((s) => ({ allProvidersCache: msg.providers ?? [] }));
  },
  login_progress(msg) {
    if (msg.reqId !== useAppStore.getState().loginReqId) return;
    useAppStore.setState((s) => ({
      loginBanner: t("notify.loginProgress", { provider: msg.provider, message: msg.message }),
      // onAuth frames carry the URL; onProgress frames do not, so keep the last one
      ...(msg.url ? { loginUrl: msg.url } : {}),
    }));
  },
  login_prompt(msg) {
    if (msg.reqId !== useAppStore.getState().loginReqId) return;
    useAppStore.setState((s) => ({ loginPromptData: msg }));
  },
  login_done(msg) {
    if (msg.reqId !== useAppStore.getState().loginReqId) return;
    if (msg.ok) {
      useAppStore.setState((s) => ({ loginBusy: false, loginBanner: null, loginUrl: null, loginPromptData: null, mpAddView: false }));
    } else if (msg.cancelled) {
      useAppStore.setState((s) => ({ loginBusy: false, loginBanner: null, loginUrl: null, loginPromptData: null }));
    } else {
      useAppStore.getState().toast(t("notify.loginFailed", { provider: msg.provider, message: msg.message }));
      useAppStore.setState((s) => ({ loginBusy: false, loginBanner: null, loginUrl: null, loginPromptData: null }));
    }
  },
  provider_key_done(msg) {
    useAppStore.setState((s) => ({ mpDetailProv: null }));
    useAppStore.getState().send({ type: "get_all_providers" });
  },
  models_config_path(msg) {
    useAppStore.getState().toast(t("notify.configPath", { path: msg.path }));
  },
  provider_models_probe(msg) {
    useAppStore.setState((s) => ({
      manualProbe: { models: msg.models ?? [], failed: !!msg.failed, message: msg.message, at: Date.now() },
      manualProbing: false,
    }));
  },
  provider_model_test(msg) {
    useAppStore.setState((s) => ({
      modelTestResults: {
        ...s.modelTestResults,
        [msg.model]: {
          status: msg.ok ? "ok" : "fail",
          latencyMs: msg.latencyMs,
          ...(msg.ok ? {} : { message: msg.message }),
          ...(msg.ok && msg.reply ? { reply: msg.reply } : {}),
          ts: Date.now(),
        },
      },
    }));
  },
  provider_models_saved(msg) {
    // models/models_catalog frames pushed by the host already refreshed the left column;
    // land back on the add-view card grid
    useAppStore.setState((s) => ({ manualSaving: false, mpManualView: false }));
    useAppStore.getState().send({ type: "get_all_providers" });
  },
  provider_model_saved(msg) {
    // The host echoes the persisted row (only the fields the user actually
    // set). Normalize it to the same 8-field shape the provider_model_meta
    // snapshot carries (missing = null) — a 4-field variant would read a
    // saved thinking/input block back as "inherit" on the next editor open.
    const saved: ManualProbeCatalogMatch = {
      name: msg.model.name ?? null,
      contextWindow: msg.model.contextWindow ?? null,
      maxTokens: msg.model.maxTokens ?? null,
      reasoning: msg.model.reasoning ?? null,
      input: msg.model.input ?? null,
      supportsTools: msg.model.supportsTools ?? null,
      thinking: msg.model.thinking ?? null,
      cost: msg.model.cost ?? null,
    };
    const bare = Object.values(saved).every((v) => v == null);
    useAppStore.setState((s) => {
      // Merge back into both snapshots (wizard probe + provider-detail meta)
      // so the editor's "saved" prefill stays current without a refetch.
      const probe = s.manualProbe;
      const meta = s.providerMeta?.provider === msg.provider ? s.providerMeta : null;
      return {
        manualModelSaving: null,
        manualProbe: probe
          ? { ...probe, models: probe.models.map((m) => (m.id === msg.model.id ? { ...m, saved } : m)) }
          : probe,
        providerMeta: meta
          ? { ...meta, rows: { ...meta.rows, [msg.model.id]: { ...meta.rows[msg.model.id], saved: bare ? null : saved } } }
          : meta,
      };
    });
  },
  provider_model_meta(msg) {
    // Stale-response guard: only the currently selected provider's snapshot lands
    if (msg.provider !== useAppStore.getState().selectedProvider) return;
    const rows: Record<string, { saved: ManualProbeCatalogMatch | null; catalog: ManualProbeCatalogMatch | null }> = {};
    for (const row of msg.models ?? []) rows[row.id] = { saved: row.saved, catalog: row.catalog };
    useAppStore.setState((s) => ({ providerMeta: { provider: msg.provider, exists: !!msg.exists, rows } }));
  },
  asset_file(msg) {
    // Frame shared by the skills/agents/mcp editors; landed wholesale, pages filter by kind. The
    // fresh object reference is what resets the "saved" indicator.
    useAppStore.setState((s) => ({
      assetFile: { type: "asset_file", kind: msg.kind ?? "agent", path: msg.path, content: msg.content },
    }));
  },
  memory_file(msg) {
    // The directory-level read carries files; row expansion/rollout returns only content
    useAppStore.setState((s) => {
      const md = s.memoryDetail;
      const next = msg.files
        ? {
            ...md,
            base: msg.path,
            files: msg.files,
            rollouts: msg.rollouts ?? [],
            active: { name: msg.file, rollout: false },
          }
        : { ...md };
      next.content = msg.content;
      next.status = "done";
      next.error = null;
      return { memoryDetail: next };
    });
  },
  asset_file_saved(msg) {
    const at = Date.now();
    useAppStore.setState((s) => ({ assetFileSaved: { kind: msg.kind, at }, assetSaved: { kind: msg.kind, at } }));
    useAppStore.getState().send({ type: "list_agent_assets" });
  },
  mcp_server_tested(msg) {
    // Land the test result and sync the row status dot; the dot covers success, so only a probe failure toasts
    useAppStore.setState((st) => {
      // Only the test-related fields of the servers array are read here
      const mcp = st.agentAssets?.mcp as { servers?: { name: string; status?: McpAssetStatus; error?: string; log?: string }[] } | undefined;
      const servers = mcp?.servers;
      const srv = servers?.find((x) => x.name === msg.name);
      const mcpTestResults = { ...st.mcpTestResults, [msg.name]: { status: msg.status, error: msg.error, log: msg.log, ts: Date.now() } };
      if (!srv || !servers || !mcp) return { mcpTestResults };
      // The frame's "ok"/"error" is the UI-side counterpart of the host health probe: this is the
      // one place a test result becomes an asset-row connection state.
      const rowStatus: McpAssetStatus = msg.status === "ok" ? "connected" : "error";
      const nextServers = servers.map((x) =>
        x === srv ? { ...x, status: rowStatus, error: msg.error, log: msg.log } : x,
      );
      return {
        mcpTestResults,
        // servers is read through a narrowed local type; the spread keeps every field at runtime, so the assertion restores the payload type
        agentAssets: { ...st.agentAssets!, mcp: { ...mcp, servers: nextServers } as McpAssetsPayload },
      };
    });
    if (msg.status !== "ok") useAppStore.getState().toast(t("notify.mcpProbeFailed", { name: msg.name, error: msg.error || "" }));
  },
  // ---- Composer sigil: slash command list (host list_commands reply; @ candidates reply of list_files) ----
  commands(msg) {
    useAppStore.setState((s) => ({
      commands: Array.isArray(msg.commands) ? msg.commands : [],
      commandsSessionId: msg.sessionId ?? "new", // a reply without a session = the new-session page's list
    }));
  },
  file_matches(msg) {
    // File-tab search replies bypass the composer mention list and land in the right panel state
    if (msg.target === "fileTab") {
      useAppStore.setState((s) => ({ rightState: { ...s.rightState, fileSearch: msg } }));
      return;
    }
    if (msg.reqId !== useAppStore.getState().mentionReqSeq) return; // stale response: the user kept typing, drop it
    useAppStore.setState((s) => ({
      mentionResult: { reqId: msg.reqId, matches: Array.isArray(msg.matches) ? msg.matches : [] },
    }));
  },
  // ---- Computer-control display dropdown (host list_displays reply) ----
  displays(msg) {
    useAppStore.setState({ computerDisplays: msg });
  },
  // ---- Right-panel open-with menu (host list_open_apps reply) ----
  open_apps(msg) {
    useAppStore.setState({ openApps: msg });
  },
  // ---- Remote control (spec §3.2): set_remote_config reply; SSOT for the settings page.
  // Successful replies carry no error and clear any previous failure; key/url are preserved
  // from the settings frame / prior remote_key reply (the remote_config wire shape omits them)
  remote_config(msg) {
    useAppStore.setState((s) => ({
      remoteConfig: { ...s.remoteConfig, enabled: msg.enabled, port: msg.port, error: msg.error ?? null },
    }));
  },
  // ---- Remote control: remote_regenerate_key reply; only the key changes ----
  remote_key(msg) {
    useAppStore.setState((s) => ({ remoteConfig: { ...s.remoteConfig, key: msg.key } }));
  },
} satisfies HandlerSlice;

// Domain key set (for the exhaustive-assertion cross-check in index)
export type SettingsFrames = keyof typeof settingsHandlers;
