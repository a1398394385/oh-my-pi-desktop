// `out://` mid-call reply card. Base parity: a reply is its own assistant block drawn right
// after the call that produced it — a `write` to out:// replaces its tool row entirely, while
// eval/bash replies follow their terminal row. The settled reply array is authoritative once the
// call completes; before that the text grows from the streamed call body (item.streamText).
import MdSurface from "./MdSurface";
import { t } from "../../i18n";

export default function OutReply({ texts }: { texts: string[] }) {
  return (
    <div className="out-reply">
      <div className="out-reply-lbl">{t("chat.toolReplies")}</div>
      {texts.map((text, i) => (
        <MdSurface className="md-body md-surface" text={text} key={i} />
      ))}
    </div>
  );
}
