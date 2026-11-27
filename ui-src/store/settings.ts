// Settings center slice: open state/current page, host settings and schema, model catalog and roles,
// provider management views, login flow state, asset editor (skills/agents/mcp/memory) reply
// landing. Moved over from store.ts (P3 wave 2).
import type { StateCreator } from "zustand";
import type { AppStore } from "./index";
import { REMOTE } from "./ws";
import type {
  ProviderAccountsFrame,
  ProviderLimitsResultFrame,
  LoginPromptFrame,
  AssetFileFrame,
  SettingsPayload,
  CapabilityKeyEntry,
  AllProviderEntry,
  UsageStats,
  AgentAssetsPayload,
  ManualProbeModel,
  ManualProbeCatalogMatch,
  ExtensionsFrame,
  DisplaysFrame,
  OpenAppsFrame,
  SshHostsFrame,
  SshTestResultFrame,
  RemoteWorkspaceAddedFrame,
  SshDirsFrame,
  McpServerTestedFrame,
} from "../types/frames";
import type { Automation, AutomationRun } from "../lib/automations";
import type { MemoryDetailState } from "../types/session";
import type { SchemaDef } from "../types/settings";

/** Remote-control service state (spec §3.2). Fields mirror the settings frame's remote segment /
 * the remote_config reply; key/url ride along from the settings frame and the remote_key reply. */
export interface RemoteConfigState {
  enabled?: boolean;
  port?: number;
  error?: string | null; // last set_remote_config failure; null/undefined = healthy
  key?: string; // full access key (settings frame / remote_key reply)
  url?: string; // prebuilt http://<lan-ip>:<port>/?t=<key> (host resolves the LAN IP; absent if unknown)
}

export interface SettingsSlice {
  settingsOpen: boolean; // fullscreen overlay open state
  settingsPage: string; // current settings page id
  settingsModelManage: boolean; // legacy manage-view flag retained for compatibility
  modelsOpen: boolean; // top-level ActivityRail model manager view
  extensionsOpen: boolean; // top-level ActivityRail extension center view
  updateVersion: string | null; // newer build found by the startup probe (sidebar badge + settings button)
  hostSettings: SettingsPayload | null;
  settingsSchema: Record<string, SchemaDef> | null; // entry shape matches SETTINGS_SCHEMA
  capabilityKeys: CapabilityKeyEntry[] | null;
  searchAvailability: Record<string, boolean> | null; // get_search_availability reply (null = not fetched yet); keys are catalog ids "web/<engine>"
  selectedProvider: string | null;
  mpAddView: boolean;
  mpRolesView: boolean;
  mpCycleView: boolean; // ctrl+p quick-switch cycle-order editor (left-column subpage under model roles)
  mpDetailProv: AllProviderEntry | null; // current provider on the provider detail page (written by card clicks)
  allProvidersCache: AllProviderEntry[] | null; // all_providers reply cache (add-view card grid)
  mpManualView: boolean; // manual-add wizard view (nested under mpAddView)
  manualProbe: { models: ManualProbeModel[]; failed: boolean; message?: string; at: number } | null; // latest probe reply
  manualProbing: boolean; // probe request in flight
  manualSaving: boolean; // save request in flight
  manualModelSaving: string | null; // per-model metadata save in flight (model id)
  providerMeta: { provider: string; exists: boolean; rows: Record<string, { saved: ManualProbeCatalogMatch | null; catalog: ManualProbeCatalogMatch | null }> } | null; // provider_model_meta reply (detail-list editor prefill)
  modelTestResults: Record<string, { status: "running" | "ok" | "fail"; latencyMs?: number; message?: string; reply?: string; ts: number }>; // per-model connectivity test (provider_model_test reply)
  loginBusy: boolean;
  loginReqId: number;
  loginBanner: string | null; // OMP login progress banner text
  loginUrl: string | null; // authorization URL of the current login, for the manual copy fallback
  loginPromptData: LoginPromptFrame | null; // login_prompt paste-code dialog data
  agentAssets: AgentAssetsPayload | null;
  pluginInstall: { spec: string; status: "running" | "ok" | "error"; message?: string } | null; // asset_plugin_install in flight / last result
  extensions: ExtensionsFrame | null; // extension-hub data frame (list_extensions / toggle_* replies)
  extensionsByScope: Record<string, ExtensionsFrame>; // same as above but accumulated per scope (for cross-scope matching of source badges on the assets page)
  usageStats: UsageStats | null;
  providerLimits: ProviderLimitsResultFrame | null; // provider_limits_result quota frame
  providerAccounts: ProviderAccountsFrame | null; // provider_accounts account list frame
  assetFile: AssetFileFrame | null; // asset_file reply (skills/agents editors filter by kind)
  assetFileSaved: { kind: string; at: number } | null; // landed from asset_file_saved (reference change drives the "saved" indicator)
  assetSaved: { kind: string; at: number } | null; // same as above, consumed by the agents page
  assetErr: { kind: string; message: string; at: number } | null; // landed when the error frame carries kind
  computerDisplays: DisplaysFrame | null; // list_displays reply: physical displays for the computer-control dropdown (null = not yet detected)
  openApps: OpenAppsFrame | null; // list_open_apps reply for one path: apps that can open it (null = not fetched yet; path mismatch = loading)
  sshHosts: SshHostsFrame["hosts"]; // user-scope ssh.json host table (welcome remote-connection dialog)
  sshTestResult: (Omit<SshTestResultFrame, "type"> & { ts: number }) | null; // latest connectivity probe (ts correlates replies)
  remoteWorkspaceAdded: (Omit<RemoteWorkspaceAddedFrame, "type"> & { ts: number }) | null; // latest add_remote_workspace reply (dialog closes itself on ok)
  sshDirs: (Omit<SshDirsFrame, "type"> & { ts: number }) | null; // latest ssh_list_dirs reply (path matches the picker's current base)
  mcpTestResults: Record<string, Omit<McpServerTestedFrame, "type" | "name"> & { ts: number }>; // per-server MCP test results (frame status stays "ok" | "error")
  memoryDetail: MemoryDetailState; // landed from the memory_file frame
  automations: Automation[]; // automations_list snapshot (host/rpc/automations.ts; empty until the first reply)
  automationRuns: Record<string, AutomationRun[]>; // runs history keyed by automation id (≤10 each, newest first)
  automationPreview: number[] | null; // automations_preview reply: up to 3 future trigger times for the editor form
  // Remote control (spec §3.2): SSOT for the settings page. Seeded from the `remote` segment
  // of the settings frame (SettingsPayload.remote), then updated by remote_config / remote_key
  // replies; `error` is the last set_remote_config failure (service kept its previous state).
  remoteConfig: RemoteConfigState | null;
  openSettings(pageId?: string, view?: "manage"): void;
  closeSettings(): void;
  openModels(): void;
  closeModels(): void;
  openExtensions(): void;
  closeExtensions(): void;
  probeUpdate(): Promise<void>;
  refreshSettingsData(): void;
}

export const createSettingsSlice: StateCreator<AppStore, [], [], SettingsSlice> = (set, get) => ({
  settingsOpen: false,
  settingsPage: "pg-general",
  settingsModelManage: false,
  modelsOpen: false,
  extensionsOpen: false,
  updateVersion: null,
  hostSettings: null,
  settingsSchema: null,
  capabilityKeys: null,
  searchAvailability: null,
  selectedProvider: null,
  mpAddView: false,
  mpRolesView: false,
  mpCycleView: false,
  mpDetailProv: null,
  allProvidersCache: null,
  loginBusy: false,
  loginReqId: 0,
  loginBanner: null,
  loginUrl: null,
  loginPromptData: null,
  agentAssets: null,
  pluginInstall: null,
  mpManualView: false,
  manualProbe: null,
  manualProbing: false,
  manualSaving: false,
  manualModelSaving: null,
  modelTestResults: {},
  providerMeta: null,
  extensions: null,
  extensionsByScope: {},
  usageStats: null,
  providerLimits: null,
  providerAccounts: null,
  assetFile: null,
  assetFileSaved: null,
  assetSaved: null,
  assetErr: null,
  sshHosts: [],
  sshTestResult: null,
  remoteWorkspaceAdded: null,
  sshDirs: null,
  mcpTestResults: {},
  computerDisplays: null,
  openApps: null,
  automations: [],
  automationRuns: {},
  automationPreview: null,
  remoteConfig: null,
  memoryDetail: { base: null, files: null, rollouts: [], active: null, status: "idle", content: "", error: null },

  openSettings(pageId = "pg-general", view?: "manage") {
    // Remote mode (spec §4.2): no settings surface on remote clients; host denylist is the
    // backstop, this only hides the entry points (Sidebar button is likewise not rendered)
    if (REMOTE) return;
    if (view === "manage" || pageId === "pg-models") {
      get().openModels();
      return;
    }
    if (pageId === "pg-extensions") {
      get().openExtensions();
      return;
    }
    set({
      settingsOpen: true,
      settingsPage: pageId,
      settingsModelManage: false,
      modelsOpen: false,
      extensionsOpen: false,
      automationsOpen: false,
    });
  },
  closeSettings() {
    set({ settingsOpen: false });
  },
  openModels() {
    if (REMOTE) return;
    set({ modelsOpen: true, extensionsOpen: false, settingsOpen: false, automationsOpen: false });
    get().send({ type: "get_settings" });
    get().send({ type: "get_models_catalog" });
    get().send({ type: "get_model_roles" });
  },
  closeModels() {
    set({ modelsOpen: false });
  },
  openExtensions() {
    if (REMOTE) return;
    set({ extensionsOpen: true, modelsOpen: false, settingsOpen: false, automationsOpen: false });
  },
  closeExtensions() {
    set({ extensionsOpen: false });
  },
  // Startup probe: one silent update_check so the sidebar can advertise a new build
  // before the user opens settings. Only desktop installs have the updater — the
  // ?preview=1 sample and remote browser have no shell, so the value stays null.
  async probeUpdate() {
    const shell = window.__TAURI__?.core?.invoke;
    if (!shell) return;
    try {
      const found = await shell<{ version: string; available: boolean }>("update_check");
      if (found.available) set((s) => ({ updateVersion: found.version }));
    } catch (error) {
      // Advisory only: a failed startup probe must not interrupt boot. The settings
      // row still offers a manual check, which owns the user-visible error toast.
      console.warn("[update] startup check failed", error);
    }
  },
  // The data-request burst when the settings center opens (moved over from the old
  // refreshSettingsData; send silently drops while not connected, and the connect onopen
  // refetches once the connection is ready)
  refreshSettingsData() {
    if (!get().settingsSchema) get().send({ type: "get_settings_schema" });
    get().send({ type: "get_settings" });
    get().send({ type: "get_models_catalog" });
    get().send({ type: "get_capability_keys" });
    get().send({ type: "get_search_availability" });
    get().send({ type: "list_agent_assets" });
    get().send({ type: "get_usage_stats" });
  },
});
