// Unified desktop window titlebar: mirrors the column geometry underneath
// ([rail spacer][tb-side | tb-div d1 | tb-center | tb-div d2 | tb-right])
// so column resizers and collapse states keep headers strictly aligned.
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../store";
import { toggleSidebar, toggleRightPanel } from "../../shell";
import { IS_WINDOWS, MOD } from "../../platform";
import { noMaximizeOnDoubleClick } from "../../lib/titlebar-drag";
import Icon from "../../Icon";
import MainHeader from "./MainHeader";
import WindowControls from "../WindowControls";

export default function TitleBar() {
  const { t } = useTranslation();
  const hostSettings = useAppStore((s) => s.hostSettings);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const profileName = hostSettings?.activeProfile || "default";

  return (
    <header id="titlebar" data-tauri-drag-region="" {...noMaximizeOnDoubleClick}>
      <div className="tb-zones" data-tauri-drag-region="">
        <div className="tb-rail-spacer" data-tauri-drag-region="" />
        <div className="tb-side" data-tauri-drag-region="">
          <span className="tb-profile" id="sideProfileName" title={profileName}>
            {profileName}
          </span>
          {!settingsOpen && (
            <button
              type="button"
              className="icon-btn tb-side-toggle"
              id="sidebarToggle"
              title={t("misc.collapseSidebar", { mod: MOD })}
              onClick={toggleSidebar}
            >
              <Icon name={sidebarCollapsed ? "panelLeftOpen" : "panelLeftClose"} />
            </button>
          )}
        </div>
        {!settingsOpen && (
          <>
            <div className="tb-div d1" aria-hidden="true" />
            <div className="tb-center" data-tauri-drag-region="">
              <MainHeader onToggleRight={toggleRightPanel} />
            </div>
            <div className="tb-div d2" aria-hidden="true" />
            <div className="tb-right" id="tb-right-zone" data-tauri-drag-region="" />
          </>
        )}
      </div>
      {IS_WINDOWS && (
        <div className="tb-win">
          <WindowControls />
        </div>
      )}
    </header>
  );
}
