import Icon from "./Icon";
import { useAppStore } from "./store";
import { initShell, applyZoom } from "./shell";
import MainColumn from "./components/main/MainColumn";
import BottomTerminal from "./components/main/BottomTerminal";
// App shell: three-column layout (sidebar / main area / right panel) + topbar +
// welcome-vs-session branching + the dock composer + toast.
// The DOM structure and class names mirror the existing static skeleton of
// ui/index.html (zero visual regression during the React migration);
// shell interactions such as collapse/theme are ported from their ui-src/shell.js
// counterparts; full capabilities (resizer drag/zoom) are noted in IMPLEMENTATION_PLAN.
import { lazy, Suspense, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { IS_WINDOWS } from "./platform";
import { headerbarDoubleClickOnly } from "./lib/titlebar-drag";
import ActivityRail from "./components/main/ActivityRail";
import { TopLeftOverlay, TopRightOverlay } from "./components/main/HeaderOverlays";
import WindowControls from "./components/WindowControls";
import Sidebar from "./components/main/sidebar/Sidebar";
import RightPanel from "./components/main/right/RightPanel";
import AutomationsPage from "./components/main/automations/AutomationsPage";
import Settings from "./components/settings/Settings";
import { LoginBanner, LoginPrompt } from "./components/settings/common";
import BootSplash from "./components/BootSplash";
import KickedScreen from "./components/main/KickedScreen";
import SearchPalette from "./components/shared/SearchPalette";
import CollabDialog from "./components/main/CollabDialog";
import SelectionAnnotate from "./components/chat/SelectionAnnotate";
import { REMOTE } from "./store/layout";

const ModelPage = lazy(() => import("./components/settings/pages/ModelPage"));
const ExtensionsPage = lazy(() => import("./components/settings/pages/ExtensionsPage"));

function Toast() {
  const toastMsg = useAppStore((s) => s.toastMsg);
  const toastErr = useAppStore((s) => s.toastErr);
  if (!toastMsg) return null;
  return (
    <div id="toast" className={toastErr ? "err" : undefined}>
      {toastErr && <Icon name="toastErr" size={13} />}
      {toastMsg}
    </div>
  );
}

export default function App() {
  const { t } = useTranslation();
  // Shell global listeners mount only once: theme restore/system theme
  // following, resizer drag, ⌘+/-/0 zoom, --col-max segments and rail
  // visibility, window click/blur menu coordination (ui-src/shell.js)
  useEffect(() => {
    initShell();
  }, []);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const rightCollapsed = useAppStore((s) => s.rightCollapsed);
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const automationsOpen = useAppStore((s) => s.automationsOpen);
  const modelsOpen = useAppStore((s) => s.modelsOpen);
  const extensionsOpen = useAppStore((s) => s.extensionsOpen);
  const narrow = useAppStore((s) => s.narrow);
  const mobileCol = useAppStore((s) => s.mobileCol);
  const kickedByOther = useAppStore((s) => s.kickedByOther);
  const paletteOpen = useAppStore((s) => s.paletteOpen);
  const inWorkspace = !settingsOpen && !automationsOpen && !modelsOpen && !extensionsOpen;
  // Page swaps remount the column: style.zoom lives on the DOM node, so re-apply the
  // remembered zoom to the freshly mounted page (sidebar/main/right/stage-card).
  useEffect(() => {
    applyZoom();
  }, [narrow, mobileCol, settingsOpen, automationsOpen, modelsOpen, extensionsOpen]);
  return (
    <>
      {/* Narrow (remote phones/tablets): one page at a time, ZCode-style — session list,
          chat and right panel each replace the previous page (spec §4.3). No persistent
          bottom tab bar and no floating drawer. */}
      {narrow ? (
        <>
          {mobileCol === "left" ? (
            <Sidebar collapsed={false} />
          ) : mobileCol === "right" ? (
            <RightPanel collapsed={false} />
          ) : (
            <MainColumn />
          )}
          {/* Remote clients get no settings surface (spec §4.2); host denylist is the backstop. */}
          {!REMOTE && <Settings />}
        </>
      ) : (
        <div id="shell">
          {IS_WINDOWS && (
            <div id="winControlsFloat" className="win-controls-float">
              <WindowControls />
            </div>
          )}
          <div id="stage-row" data-tauri-drag-region="" {...headerbarDoubleClickOnly}>
            {inWorkspace && <TopLeftOverlay />}
            {inWorkspace && <TopRightOverlay />}
            <div className="rail-slot">
              <ActivityRail collapsedHost={inWorkspace && sidebarCollapsed} inCard={!inWorkspace} />
            </div>
            <div
              id="stage"
              className={inWorkspace ? (sidebarCollapsed ? "in-ws collapsed-side" : "in-ws") : "in-page"}
              data-tauri-drag-region=""
              {...headerbarDoubleClickOnly}
            >
              {inWorkspace && (
                <>
                  <Sidebar collapsed={sidebarCollapsed} />
                  <div id="left-resizer" className="resizer" title={t("misc.dragResize")} hidden={sidebarCollapsed}></div>
                  {/* Center card + bottom terminal card stacked with the shell gap; the right panel
                      spans the full height beside them. */}
                  <div id="center">
                    <MainColumn />
                    <BottomTerminal />
                  </div>
                  <div id="right-resizer" className="resizer" title={t("misc.dragResize")} hidden={rightCollapsed}></div>
                  <RightPanel collapsed={rightCollapsed} />
                </>
              )}
              {automationsOpen && (
                <div id="stage-card" data-tauri-drag-region="" {...headerbarDoubleClickOnly}>
                  <div id="stage-page" data-tauri-drag-region="" {...headerbarDoubleClickOnly}>
                    <AutomationsPage />
                  </div>
                </div>
              )}
              {!REMOTE && modelsOpen && (
                <div id="stage-card" data-tauri-drag-region="" {...headerbarDoubleClickOnly}>
                  <div id="stage-page" data-tauri-drag-region="" {...headerbarDoubleClickOnly}>
                    <LoginBanner />
                    <LoginPrompt />
                    <Suspense fallback={null}>
                      <ModelPage />
                    </Suspense>
                  </div>
                </div>
              )}
              {!REMOTE && extensionsOpen && (
                <div id="stage-card" data-tauri-drag-region="" {...headerbarDoubleClickOnly}>
                  <div id="stage-page" data-tauri-drag-region="" {...headerbarDoubleClickOnly}>
                    <Suspense fallback={null}>
                      <ExtensionsPage />
                    </Suspense>
                  </div>
                </div>
              )}
              {/* Remote clients get no settings surface (spec §4.2); host denylist is the backstop. */}
              {!REMOTE && <Settings />}
            </div>
          </div>
        </div>
      )}
      <SearchPalette />
      <CollabDialog />
      {/* Takeover outranks every page: the stale app underneath stays mounted but blocked */}
      {kickedByOther && <KickedScreen />}
      {/* Selection comments over assistant output (portals its pill/card to body) */}
      <SelectionAnnotate />
      <BootSplash />
      <Toast />
    </>
  );
}
