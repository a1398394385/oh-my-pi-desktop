// Persistent desktop headerbar corner controls: mounted above #stage in #stage-row so
// profile name, sidebar/right-panel collapse buttons, and the collapsed new-task trigger
// stay at fixed window coordinates without unmounting or flickering during panel transitions.
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useAppStore, showWelcomeScreen, initNewSessionModel, activeOpen } from "../../store";
import { toggleSidebar, toggleRightPanel } from "../../shell";
import { MOD } from "../../platform";
import Icon from "../../Icon";

export function TopLeftOverlay() {
  const { t } = useTranslation();
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const hostSettings = useAppStore((s) => s.hostSettings);
  const profileName = hostSettings?.activeProfile || "default";
  const barRef = useRef<HTMLDivElement>(null);

  // Publish the bar's local layout width so collapsed .chat-head shifts its title right of it.
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const sync = () => {
      document.documentElement.style.setProperty("--top-left-w", `${Math.ceil(el.offsetWidth)}px`);
    };
    sync();
    if (typeof ResizeObserver === "undefined") {
      return () => {
        document.documentElement.style.removeProperty("--top-left-w");
      };
    }
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty("--top-left-w");
    };
  }, [profileName, sidebarCollapsed]);

  return (
    <div className="top-left-slot">
      <div
        id="topLeftBar"
        ref={barRef}
        className={sidebarCollapsed ? "collapsed-side" : undefined}
      >
        <button
          type="button"
          className="icon-btn shrink-0"
          id="sidebarToggle"
          title={t("misc.collapseSidebar", { mod: MOD })}
          onClick={toggleSidebar}
        >
          <Icon name={sidebarCollapsed ? "panelLeftOpen" : "panelLeftClose"} />
        </button>
        <span className="head-profile" id="sideProfileName" title={profileName}>
          {profileName}
        </span>
        <span className={"top-left-extra" + (sidebarCollapsed ? " open" : "")}>
          <button
            type="button"
            className="icon-btn shrink-0"
            id="headNewTask"
            tabIndex={sidebarCollapsed ? undefined : -1}
            aria-hidden={!sidebarCollapsed}
            title={t("sidebar.newTask")}
            onClick={() => {
              if (useAppStore.getState().isCreatingNew) {
                useAppStore.setState({ newSessionDirty: false });
                initNewSessionModel(true);
              }
              showWelcomeScreen(activeOpen()?.cwd);
            }}
          >
            <Icon name="messagePlus" size={16} />
          </button>
          <span className="head-sep" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}

export function TopRightOverlay() {
  const { t } = useTranslation();
  const rightCollapsed = useAppStore((s) => s.rightCollapsed);

  return (
    <div className="top-right-slot">
      <div id="topRightBar">
        <button
          type="button"
          className="icon-btn shrink-0"
          id="panelToggle"
          title={t("misc.collapseRightPanel")}
          onClick={toggleRightPanel}
        >
          <Icon name={rightCollapsed ? "panelRightOpen" : "panelRightClose"} />
        </button>
      </div>
    </div>
  );
}
