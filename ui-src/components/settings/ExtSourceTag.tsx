// Source badge for asset rows (skills / MCP), resolved against the extension center's
// per-scope snapshots: match by exact path, else kind + name (active wins); when the center
// side is disabled/shadowed a warning badge is appended, and a miss renders the fallback.
import { useEffect, type ReactNode } from "react";
import { useAppStore, send } from "../../store";
import { t } from "../../i18n";
import type { ExtensionItem } from "../../types/frames";

const LEVEL_LABEL_KEYS: Record<string, string> = { user: "settingsPage.shared.levelUser", project: "settingsPage.shared.levelProject", native: "settingsPage.shared.levelNative" };

// Fetch extension data for all scopes when entering an asset page: profile first, because
// its reply carries the scopes list, then each project scope.
export function useExtSources(): void {
  const scopes = useAppStore((s) => s.extensionsByScope["profile"]?.scopes);
  useEffect(() => {
    send({ type: "list_extensions", scope: "profile" });
  }, []);
  // Re-request on every mount: the store keeps per-scope snapshots for the page's lifetime and
  // neither a host restart nor a provider toggle elsewhere invalidates them, so a cached
  // disabled/shadowed row kept painting its stale tag next to a live row.
  useEffect(() => {
    for (const sc of scopes ?? []) {
      if (sc.id !== "profile") send({ type: "list_extensions", scope: sc.id });
    }
  }, [scopes]);
}

// Re-request every known scope after an on-page toggle: the cached per-scope
// snapshots still carry the pre-toggle state, which kept rendering the stale
// Disabled/masked warning tag next to a switch the user had just flipped.
export function refreshExtSources(): void {
  const byScope = useAppStore.getState().extensionsByScope;
  send({ type: "list_extensions", scope: "profile" });
  for (const sc of byScope.profile?.scopes ?? []) {
    if (sc.id !== "profile") send({ type: "list_extensions", scope: sc.id });
  }
}

function matchExt(items: ExtensionItem[], kind: string, name: string, path?: string): ExtensionItem | undefined {
  const candidates = path
    ? items.filter((x) => x.kind === kind && x.path === path)
    : items.filter((x) => x.kind === kind && x.name === name);
  return candidates.find((x) => x.state === "active") ?? candidates[0];
}

export function ExtSourceTag({ kind, name, path, fallback }: { kind: string; name: string; path?: string; fallback?: ReactNode }) {
  const byScope = useAppStore((s) => s.extensionsByScope);
  const items = Object.values(byScope).flatMap((f) => f.extensions);
  const ext = matchExt(items, kind, name, path);
  if (!ext) return <>{fallback ?? null}</>;
  const level = LEVEL_LABEL_KEYS[ext.source.level] ? t(LEVEL_LABEL_KEYS[ext.source.level]) : ext.source.level;
  const stateText =
    ext.state === "active" ? t("settingsPage.shared.stateActive") : ext.state === "shadowed" ? t("settingsPage.shared.stateShadowedBy", { name: ext.shadowedBy ?? t("settingsPage.shared.sameNameEntry") }) : t("settingsPage.ext.extCenterDisabled");
  return (
    <>
      <span className="tag" title={t("settingsPage.ext.sourceTitle", { provider: ext.source.providerName, level, state: stateText })}>
        {ext.source.providerName}
      </span>
      {ext.state !== "active" ? (
        <span className="tag ext-tag-warn">{ext.state === "shadowed" ? t("settingsPage.shared.shadowedTag") : t("settingsPage.shared.disabledTag")}</span>
      ) : null}
    </>
  );
}
