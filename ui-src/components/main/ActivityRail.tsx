// Left desktop activity rail: switches the stage between the main workspace
// ("home"), automations, model manager, extension center and settings, and anchors
// the application brand mark at the bottom.
import { useTranslation } from "react-i18next";
import appIcon from "../../../ui/app-icon.png";
import { useAppStore, openSettings, openModels, openExtensions } from "../../store";
import { REMOTE } from "../../store/layout";
import { headerbarDoubleClickOnly } from "../../lib/titlebar-drag";
import Icon from "../../Icon";

export default function ActivityRail({
  collapsedHost = false,
  inCard = false,
}: {
  collapsedHost?: boolean;
  inCard?: boolean;
}) {
  const { t } = useTranslation();
  const automationsOpen = useAppStore((s) => s.automationsOpen);
  const modelsOpen = useAppStore((s) => s.modelsOpen);
  const extensionsOpen = useAppStore((s) => s.extensionsOpen);
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const updateVersion = useAppStore((s) => s.updateVersion);

  const homeActive = !automationsOpen && !modelsOpen && !extensionsOpen && !settingsOpen;
  const settingsTitle = updateVersion
    ? `${t("sidebar.updateReady", { version: updateVersion })} — ${t("sidebar.updateReadyHint")}`
    : t("sidebar.settings");
  const cls = [collapsedHost ? "collapsed-host" : "", inCard ? "in-card" : ""].filter(Boolean).join(" ") || undefined;

  return (
    <nav
      id="rail"
      className={cls}
      aria-label={t("sidebar.home")}
      data-tauri-drag-region=""
      {...headerbarDoubleClickOnly}
    >
      <button
        type="button"
        id="railHome"
        className={"rail-item" + (homeActive ? " on" : "")}
        title={t("sidebar.home")}
        aria-pressed={homeActive}
        onClick={() => {
          useAppStore.setState({
            automationsOpen: false,
            modelsOpen: false,
            extensionsOpen: false,
            settingsOpen: false,
          });
        }}
      >
        <Icon name="house" size={18} />
      </button>
      <button
        type="button"
        id="railAutomations"
        className={"rail-item" + (automationsOpen ? " on" : "")}
        title={t("sidebar.automations")}
        aria-pressed={automationsOpen}
        onClick={() => {
          if (!automationsOpen) useAppStore.getState().openAutomations();
        }}
      >
        <Icon name="clock" size={18} />
      </button>
      {!REMOTE && (
        <button
          type="button"
          id="railModels"
          className={"rail-item" + (modelsOpen ? " on" : "")}
          title={t("settingsPage.model.manageTitle")}
          aria-pressed={modelsOpen}
          onClick={() => {
            if (!modelsOpen) openModels();
          }}
        >
          <Icon name="box" size={18} />
        </button>
      )}
      {!REMOTE && (
        <button
          type="button"
          id="railExtensions"
          className={"rail-item" + (extensionsOpen ? " on" : "")}
          title={t("settingsPage.nav.extensions")}
          aria-pressed={extensionsOpen}
          onClick={() => {
            if (!extensionsOpen) openExtensions();
          }}
        >
          <Icon name="extensions" size={18} />
        </button>
      )}
      {!REMOTE && (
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
