// Thinking row: the thinking label always shows under any setting (uiPrefs.showThinking only
// decides the default expand state when streaming starts; the expand state itself is recorded on
// item.expanded and written by the store). Click the label row to expand/collapse think-body.
// Folding mid-stream is allowed: the scroll latch handles the height fight, and a user-folded
// block stays folded as new content arrives. React's node reuse keeps the clicked row in place
// (unchanged scrollTop), and when glued to the bottom Chat's scroll effect pins it.
import Icon from "../../Icon";
import { useLift, patchActiveItem } from "./parts";
import { t } from "../../i18n";

// Minimal renderable shape of a thinking row: the thinking entry itself; when a tool entry
// (name === "thinking") is routed in via the ToolRow fallback, these optional fields are
// undefined at runtime (structurally compatible, no assertion needed)
interface ThinkRowItem {
  text: string;
  thinking?: string;
  expandable?: boolean;
  expanded?: boolean;
  streaming?: boolean;
}

export default function ThinkingRow({ item, fk }: { item: ThinkRowItem; fk?: string }) {
  const [closing, close, liftRef] = useLift();
  const expandable = item.expandable || item.thinking;
  const open = !!item.expanded && !closing;

  const toggle = () => {
    if (item.expanded) close(() => patchActiveItem(item, (it) => { it.expanded = false; }));
    else patchActiveItem(item, (it) => { it.expanded = true; });
  };

  return (
    <>
      <div
        className="act think"
        data-fk={fk || undefined}
        style={expandable ? { cursor: "pointer" } : undefined}
        onClick={expandable ? toggle : undefined}
      >
        <Icon name="think" size={15} className="th-ic" />
        <span className="lbl">{item.streaming ? t("chat.thinkingNow") : item.text || t("chat.thinkingFallback")}</span>
        {expandable && (
          <span className={"ed-arrow" + (open ? " open" : "")}>
            <Icon name="chevronRight" />
          </span>
        )}
      </div>
      {/* Body stays mounted while closing (gated on expanded alone, not the arrow's `open`) so useLift can animate its height before the commit unmounts it */}
      {(item.expanded || closing) && (item.thinking || item.streaming) && (
        <div ref={liftRef} className="think-body kids-in">
          <div className="think-content">{item.thinking || "…"}</div>
        </div>
      )}
    </>
  );
}
