// Left desktop activity rail: switches the stage between the main workspace
// ("home") and settings, and anchors the application brand mark at the bottom.
import { useTranslation } from "react-i18next";
import appIcon from "../../../ui/app-icon.png";
import { useAppStore, invoke, openSettings, closeSettings } from "../../store";
import { REMOTE } from "../../store/layout";
import Icon from "../../Icon";

export default function ActivityRail() {
  const { t } = useTranslation();
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const updateVersion = useAppStore((s) => s.updateVersion);

  const settingsTitle = updateVersion
    ? `${t("sidebar.updateReady", { version: updateVersion })} — ${t("sidebar.updateReadyHint")}`
    : t("sidebar.settings");

  return (
    <nav id="rail" aria-label={t("sidebar.home")}>
      <button
        type="button"
        className={"rail-item" + (!settingsOpen ? " on" : "")}
        title={t("sidebar.home")}
        aria-pressed={!settingsOpen}
        onClick={() => {
          if (settingsOpen) closeSettings();
        }}
      >
        <Icon name="house" size={18} />
      </button>
      {invoke && !REMOTE && (
        <button
          type="button"
          id="settingsBtn"
          className={"rail-item" + (settingsOpen ? " on" : "")}
          title={settingsTitle}
          aria-pressed={settingsOpen}
          onClick={() => {
            if (!settingsOpen) openSettings();
          }}
        >
          <Icon name="settings" size={18} />
          {updateVersion && <span className="rail-dot" />}
        </button>
      )}
      <div className="rail-spacer" />
      <div className="rail-brand">
        <img src={appIcon} alt="OMP Desktop" />
      </div>
    </nav>
  );
}
