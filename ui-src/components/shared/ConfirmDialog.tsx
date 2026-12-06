// Confirm dialog: lp-mask/lp-box class names kept as-is; a click on the blank mask counts as
// cancel. Same contract as confirmDialog in components/settings/common.tsx, minus the Promise.
import { useTranslation } from "react-i18next";

interface ConfirmDialogProps {
  title: string;
  message?: string;
  confirmText?: string;
  danger?: boolean;
  onDone: (ok: boolean) => void;
}

export default function ConfirmDialog({ title, message = "", confirmText, danger = false, onDone }: ConfirmDialogProps) {
  const { t } = useTranslation();
  return (
    <div
      className="lp-mask"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDone(false);
      }}
    >
      <div className="lp-box">
        <div className="lp-msg">{title}</div>
        {message ? <div className="cf-msg">{message}</div> : null}
        <div className="lp-row">
          <button className="save-btn" onClick={() => onDone(false)}>
            {t("common.cancel")}
          </button>
          <button className={"save-btn" + (danger ? " danger" : "")} onClick={() => onDone(true)}>
            {confirmText ?? t("common.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
