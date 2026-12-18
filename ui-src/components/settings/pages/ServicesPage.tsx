// Settings · Services page (pg-services): the model-kind roles (web search / dictation / judge /
// image) with their engine API keys, voice TTS/STT, and the kimi auto-thinking switch that used to
// live on the providers page. Search engines and the TypeSafe judge backend are configured here
// instead of on the Model page. Page chrome follows the shared settings group idiom (.set-group-tt
// heading above one .set-card); rows use the canonical .srow.set-row language, engine keys reuse
// .pd-key-row + .inp + .save-btn, and schema rows stay outside the cards (never nested).
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore, send, toast } from "../../../store";
import Icon from "../../../Icon";
import SchemaRows from "../SchemaRows";
import { PAGE_PLACEMENT } from "../placement";
import { RolePicker, roleSelLabel, type ModelRole } from "../RolePicker";
import type { CatalogModel } from "../../ModelPicker";
import { Sel, Srow } from "../common";
import { VoiceSttSection, VoiceTtsSection } from "./VoiceSection";
import type { CapabilityKeyEntry } from "../../../types/frames";

// Flat single-level picker for the WEB role: lists the usable search engines directly (no
// provider cascade). Usability comes from the host's search_availability frame — the base's
// explicit-availability predicate per engine (key configured / free public engine / local
// instance); until the reply lands, every search-kind model renders unfiltered. A current
// value that is not an available engine (e.g. a grounding chat model hand-set in settings)
// is appended so it stays visible and can be switched away from.
// The null id ("default" entry) maps to the empty string option value; onPick maps it back.
function WebSearchSel({ role, allModels }: { role: ModelRole; allModels: CatalogModel[] }) {
  const { t } = useTranslation();
  const availability = useAppStore((s) => s.searchAvailability);

  const engines = allModels.filter((m) => (m.kind ?? "chat") === "search" && (availability ? availability[m.id] !== false : true));
  const currentId = role.value ?? null;
  const current = currentId ? allModels.find((m) => m.id === currentId) : undefined;
  const items: { id: string | null; label: string }[] = [
    { id: null, label: t("settingsPage.model.roleDefault") },
    ...engines.map((m) => ({ id: m.id as string | null, label: m.name })),
  ];
  if (current && !engines.some((m) => m.id === current.id)) items.push({ id: current.id, label: current.name });

  const pick = (id: string | null) => {
    if ((role.value ?? null) !== id) send({ type: "set_model_role", role: role.id, value: id });
  };

  return (
    <Sel
      className="mp-role-sel"
      menuClassName="model mp-role-menu"
      label={roleSelLabel(role)}
      value={currentId ?? ""}
      options={items.map((it) => ({
        v: it.id ?? "",
        label: it.label,
        ck: currentId === it.id ? "✓" : "",
      }))}
      onPick={(v) => pick(v === "" ? null : v)}
    />
  );
}

// `picker` overrides the default ctl content (the WEB row swaps in the flat WebSearchSel).
function CapabilityRoleRow({ role, desc, picker }: { role: ModelRole; desc: string; picker?: React.ReactNode }) {
  const allModels = useAppStore((s) => s.modelCatalog);
  return (
    <Srow
      title={
        <>
          {role.name}
          {role.tag ? <span className="tag">{role.tag}</span> : null}
        </>
      }
      desc={desc}
    >
      {picker ?? <RolePicker role={role} allModels={allModels} />}
    </Srow>
  );
}

// Env-var-only configuration shows the tag without a clear button (there is no stored credential
// to clear).
function KeyRow({ entry }: { entry: CapabilityKeyEntry }) {
  const { t } = useTranslation();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  // Any status flip (save/clear landed via the capability_keys push) resets the local input
  useEffect(() => {
    setKey("");
    setBusy(false);
  }, [entry.configured, entry.stored]);
  return (
    <Srow
      title={entry.label}
      desc={
        entry.configured
          ? t("settingsPage.cap.keyConfigured")
          : t("settingsPage.cap.keyMissing", { env: entry.envVar })
      }
    >
      {entry.configured ? (
        <>
          <span className="tag">{t("settingsPage.cap.configured")}</span>
          {entry.stored ? (
            <button
              type="button"
              className="mp-role-clear"
              title={t("settingsPage.cap.clearKey")}
              onClick={() => {
                setBusy(true);
                send({ type: "provider_logout", provider: entry.id });
              }}
            >
              <Icon name="xmark" size={14} />
            </button>
          ) : null}
        </>
      ) : (
        <div className="pd-key-row">
          <input
            className={"inp" + (busy ? " disabled" : "")}
            type="password"
            placeholder={t("settingsPage.cap.keyPlaceholder")}
            value={key}
            disabled={busy}
            onChange={(e) => setKey(e.target.value)}
          />
          <button
            type="button"
            className={"save-btn" + (busy ? " busy" : "")}
            disabled={busy}
            onClick={() => {
              const k = key.trim();
              if (!k) {
                toast(t("settingsPage.model.apiKeyMissing"));
                return;
              }
              setBusy(true);
              send({ type: "provider_set_key", provider: entry.id, key: k });
            }}
          >
            {busy ? <Icon name="refresh" size={14} /> : t("common.save")}
          </button>
        </div>
      )}
    </Srow>
  );
}

// Heading + one card; shared by every capability block so their chrome stays identical
function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <>
      <div className="set-group-tt">
        {title}
        {hint ? (
          <span className="gtt-hint" data-hint={hint}>
            <Icon name="info" size={14} />
          </span>
        ) : null}
      </div>
      <div className="set-card">{children}</div>
    </>
  );
}

export default function ServicesPage() {
  const { t } = useTranslation();
  const hostSettings = useAppStore((s) => s.hostSettings);
  const kimiKnown = typeof hostSettings?.kimiAutoThinking === "boolean";
  const kimiAutoThinking = kimiKnown && !!hostSettings?.kimiAutoThinking;
  const allModels = useAppStore((s) => s.modelCatalog);
  const modelRoles = useAppStore((s) => s.modelRoles);
  const capabilityKeys = useAppStore((s) => s.capabilityKeys);
  const kindRoles = (modelRoles ?? []).filter((r) => r.section === "kind");
  const role = (id: string) => kindRoles.find((r) => r.id === id);
  const webKeys = (capabilityKeys ?? []).filter((k) => k.id !== "typesafe");
  const typesafeKey = (capabilityKeys ?? []).find((k) => k.id === "typesafe");
  const webRole = role("web");
  return (
    <div className="set-page" id="pg-services">
      <div className="set-tt">{t("settingsPage.nav.services")}</div>
      <div className="set-group-tt">{t("settingsPage.providers.kimiGroup")}</div>
      <div className="set-card">
        <div className="srow">
          <div className="srow-tx">
            <b>{t("settingsPage.providers.kimiAutoThinking")}</b>
            <span>{t("settingsPage.providers.kimiAutoThinkingDesc")}</span>
          </div>
          <div
            className={"tg" + (kimiAutoThinking ? " on" : "") + (kimiKnown ? "" : " disabled")}
            id="tgKimiAutoThinking"
            onClick={() => send({ type: "set_kimi_auto_thinking", enabled: !kimiAutoThinking })}
          >
            <i></i>
          </div>
        </div>
      </div>

      {webRole && (
        <Group title={t("settingsPage.cap.web.title")} hint={t("settingsPage.cap.keysDesc")}>
          <CapabilityRoleRow
            role={webRole}
            desc={t("settingsPage.cap.web.desc")}
            picker={<WebSearchSel role={webRole} allModels={allModels} />}
          />
          {webKeys.map((k) => (
            <KeyRow entry={k} key={k.id} />
          ))}
        </Group>
      )}

      <VoiceTtsSection />

      <VoiceSttSection />

      {role("judge") && (
        <Group title={t("settingsPage.cap.judge.title")}>
          <CapabilityRoleRow role={role("judge")!} desc={t("settingsPage.cap.judge.desc")} />
          {typesafeKey ? <KeyRow entry={typesafeKey} /> : null}
        </Group>
      )}

      {role("image") && (
        <Group title={t("settingsPage.cap.image.title")}>
          <CapabilityRoleRow role={role("image")!} desc={t("settingsPage.cap.image.desc")} />
        </Group>
      )}

      <SchemaRows sections={PAGE_PLACEMENT["pg-services"]} />
    </div>
  );
}
