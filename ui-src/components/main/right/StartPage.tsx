// Empty-state launcher shown while every right panel tab is closed (ZCode side-pane parity).
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store";
import Icon from "../../../Icon";
import { TAB_META, openRightTab } from "./tabs";
import { openNewTermTab } from "./termTabs";

export default function StartPage() {
  const { t } = useTranslation();
  const s = useAppStore((st) => (st.activePath ? st.openSessions.get(st.activePath) : undefined));
  return (
    <div className="rt-start">
      <span className="inline-flex items-center text-faint mb-3">
        <Icon name="panelRight" size={30} />
      </span>
      <div className="text-ui-xl font-semibold leading-[28px] text-text" /* style-token-ignore */>{t("right.openTab")}</div>
      <div className="text-ui-base leading-5 text-dim mt-1 mb-5">{t("right.startSub")}</div>
      <div className="rt-list">
        {["subagent", "btw", "gitdiff", "file", "terminal", "browser"].map((name) => {
          const meta = TAB_META[name];
          const off = name === "gitdiff" && !s?.isGit;
          return (
            <button
              key={name}
              className={"rt-item" + (off ? " off" : "")}
              title={off ? t("right.notGitRepo") : undefined}
              onClick={off ? undefined : () => { if (name === "terminal") openNewTermTab(); else openRightTab(name); }}
            >
              <span className="rt-item-ic">
                <Icon name={meta.icon} size={15} />
              </span>
              <span className="rt-item-tx">{t(meta.label)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
