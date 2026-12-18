// Confirm dialog on the Radix Dialog primitives: they supply Esc / mask-click close / focus
// trap, while .confirm-box keeps the app's popover-card visuals. Every button closes through
// DialogClose → onOpenChange(false) → onClose, so the confirm button carries only the business
// onConfirm; autoFocus is what makes Enter confirm.
import { useTranslation } from "react-i18next";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "../../ui/dialog";

export default function ConfirmDialog({ title, message, confirmText, cancelText, danger = false, onConfirm, onClose }: {
  title?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent
        className="w-[480px] max-w-[calc(100vw-48px)] p-[16px_18px_14px]"
        aria-describedby={undefined}
      >
        {title && <DialogTitle className="confirm-title">{title}</DialogTitle>}
        {message && <DialogDescription className="confirm-desc">{message}</DialogDescription>}
        <DialogFooter className="confirm-actions">
          <DialogClose asChild>
            <button type="button" className="confirm-btn">{cancelText ?? t("common.cancel")}</button>
          </DialogClose>
          <DialogClose asChild>
            <button
              type="button"
              className={"confirm-btn" + (danger ? " danger" : "")}
              autoFocus
              onClick={() => { onConfirm?.(); }}
            >
              {confirmText ?? t("common.confirm")}
            </button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
