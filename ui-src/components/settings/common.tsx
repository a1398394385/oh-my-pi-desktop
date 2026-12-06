// Settings hub shared pieces: Promise-style confirm dialog, OMP login banner / paste-code
// dialog, empty-state row, provider icon map, and the shared row controls
// (Toggle / Sel / Srow — the .tg / .sel / .srow.set-row language of the old settings DOM).
// Ported from ui/settings/providers.js (confirmDialog / showLoginBanner / showLoginPrompt)
// and PROV_IC at the top of ui/settings/index.js; dialog DOM language (.lp-mask/.lp-box/
// .login-banner) is 1:1 with the old version.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { useAppStore, setBump, send, effZoom } from "../../store";
import { t } from "../../i18n";
import Icon from "../../Icon";
import { claimDropdown, releaseDropdown } from "../../lib/dropdownExclusive";
import { copyText } from "../main/sidebar/util";

export { PROV_IC } from "../shared/models/providers";

export interface ConfirmDialogProps {
  title: string;
  message?: string;
  confirmText?: string;
  danger?: boolean;
}

// Promise-based replacement for the native confirm (consistent look under WKWebView): mask
// or cancel resolve false, danger paints the confirm button red. Each call mounts its own
// React root on document.body and unmounts it on close.
export function confirmDialog({ title, message = "", confirmText, danger = false }: ConfirmDialogProps): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    // Body sits outside the zoomed #settings subtree: carry the current zoom on
    // the host so the dialog matches the page (shortcut: zoom changes while the
    // dialog is open are not re-applied)
    (host.style as CSSStyleDeclaration & { zoom: string }).zoom = String(effZoom());
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (val: boolean) => {
      root.unmount();
      host.remove();
      resolve(val);
    };
    root.render(
      createElement("div", {
        className: "lp-mask",
        onClick: (e) => { if (e.target === e.currentTarget) done(false); },
      },
        createElement("div", { className: "lp-box" },
          createElement("div", { className: "lp-msg" }, title),
          message ? createElement("div", { className: "cf-msg" }, message) : null,
          createElement("div", { className: "lp-row" },
            createElement("button", { type: "button", className: "save-btn", onClick: () => done(false) }, t("common.cancel")),
            createElement("button", {
              type: "button",
              className: "save-btn" + (danger ? " danger" : ""),
              autoFocus: true,
              onClick: () => done(true),
            }, confirmText ?? t("common.confirm")),
          ),
        ),
      ),
    );
  });
}

// Bottom progress bar while login is in flight; the cancel button manually interrupts a
// login whose browser auth page was already closed.
export function LoginBanner() {
  const loginBanner = useAppStore((s) => s.loginBanner);
  const loginUrl = useAppStore((s) => s.loginUrl);
  const [copied, setCopied] = useState(false);
  useEffect(() => setCopied(false), [loginUrl]);
  if (loginBanner == null) return null;
  return (
    <div className="login-banner" id="loginBanner">
      <span>{loginBanner}</span>
      {loginUrl ? (
        // Fallback for a browser that never opened (or a blocked auth host): the URL
        // rides on the login_progress frame, so paste it into any browser by hand.
        <button
          type="button"
          className="save-btn"
          title={loginUrl}
          onClick={() => {
            copyText(loginUrl);
            setCopied(true);
          }}
        >
          {copied ? t("settingsPage.login.copied") : t("settingsPage.login.copyLink")}
        </button>
      ) : null}
      <button type="button" className="save-btn" onClick={() => send({ type: "provider_login_cancel" })}>
        {t("settingsPage.login.cancelLogin")}
      </button>
    </div>
  );
}

// Paste-code dialog of the login flow (host relays via login_prompt). Data source:
// loginPromptData selector ({ id, message, secret, reqId }); both confirm and cancel reply
// login_prompt_reply (empty string = cancel); mask click only closes the dialog — the host
// side still waits for input (old semantics preserved).
export function LoginPrompt() {
  const msg = useAppStore((s) => s.loginPromptData);
  const [text, setText] = useState("");
  useEffect(() => { setText(""); }, [msg?.id]);
  if (!msg) return null;
  const close = () => { setBump({ loginPromptData: null }); };
  const reply = (t: string) => {
    send({ type: "login_prompt_reply", id: msg.id, text: t });
    close();
  };
  return (
    <div
      className="lp-mask"
      id="loginPromptMask"
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={(e) => { if (e.key === "Enter") reply(text); }}
    >
      <div className="lp-box">
        <div className="lp-msg" style={{ whiteSpace: "pre-wrap" }}>{msg.message || t("settingsPage.login.authPrompt")}</div>
        <input
          className="inp"
          type={msg.secret ? "password" : "text"}
          placeholder={msg.placeholder || t("settingsPage.login.authPlaceholder")}
          value={text}
          autoFocus
          onChange={(e) => setText(e.target.value)}
        />
        <div className="lp-row">
          <button type="button" className="save-btn" onClick={() => reply(text)}>{t("common.confirm")}</button>
          <button type="button" className="save-btn" onClick={() => reply("")}>{t("common.cancel")}</button>
        </div>
      </div>
    </div>
  );
}

// Empty/loading placeholder for settings card lists; MCP and skills pages pass their own
// empty-state class so the row keeps the legacy markup.
export function emptyRow(text: string, cls?: string) {
  if (cls) return <div className={cls}><span>{text}</span></div>;
  return <div className="srow"><div className="srow-tx"><span>{text}</span></div></div>;
}

export function Toggle({ on, disabled, onChange }: { on: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <div className={"tg" + (on ? " on" : "") + (disabled ? " disabled" : "")} onClick={onChange}>
      <i></i>
    </div>
  );
}

// While open, claim the global dropdown slot (opening any dropdown closes the previous one,
// site-wide via lib/dropdownExclusive) and close on any document click. The close callback
// lives in a ref so inline arrows do not re-arm the listeners on every render.
export function useDropdownClose(open: boolean, close: () => void): void {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onClose = () => closeRef.current();
    claimDropdown(onClose);
    document.addEventListener("click", onClose);
    return () => {
      document.removeEventListener("click", onClose);
      releaseDropdown(onClose);
    };
  }, [open]);
}

// The trigger must already be as wide as its widest option, otherwise opening visibly widens the
// block (a menu can never be narrower than its content). Lays the menu out off-screen for one
// measurement pass, so max-content width is real, then pins the trigger's min-width to it.
export function sizeTriggerToMenu(sel: HTMLElement, menu: HTMLElement): void {
  if (!sel.offsetWidth) return; // page hidden: nothing measurable yet
  const prev = menu.getAttribute("style") ?? "";
  menu.style.cssText =
    "position:absolute;left:-9999px;top:0;display:block;visibility:hidden;width:max-content;min-width:0";
  const width = menu.offsetWidth;
  menu.setAttribute("style", prev);
  sel.style.minWidth = width ? `${width}px` : "";
}

// In-place expansion: the selected row lands exactly on the trigger, the rest of the options
// extend above and below it (the trigger is hidden while open, so one box appears to grow out of
// the button). Row height must equal trigger height or the alignment drifts — the #settings 32px
// grid in common.css guarantees both.
// When the menu top would leave the scroll container, the whole block shifts down so the first
// row stays visible.
export function anchorMenuToSelection(sel: HTMLElement, menu: HTMLElement): void {
  menu.style.bottom = "auto";
  // `.mi.on` is the options-mode marker; pages that only carry a ck glyph (Sel without a value
  // prop) mark the current row by a non-empty .mi-ck instead.
  const on =
    menu.querySelector<HTMLElement>(".mi.on") ??
    [...menu.querySelectorAll<HTMLElement>(".mi")].find((mi) => mi.querySelector(".mi-ck")?.textContent?.trim()) ??
    null;
  if (!on) {
    menu.style.top = "";
    return;
  }
  // Distance from the menu's top edge to the selected row's top edge (menu padding included);
  // lifting the menu by exactly that puts the row on the trigger. Rects are visual px under
  // #settings zoom, while style.top is layout px.
  const zoom = effZoom();
  const shift = on.getBoundingClientRect().top - menu.getBoundingClientRect().top;
  let top = -shift / zoom;
  menu.style.top = `${top}px`;
  const bound = sel.closest("#setBody, #stage-page");
  if (bound) {
    const over = menu.getBoundingClientRect().top - bound.getBoundingClientRect().top;
    if (over < 0) menu.style.top = `${top - over / zoom}px`;
  }
}

export interface SelOption {
  v: string;
  label: ReactNode;
  /** "✓" on the current option; "" keeps the slot so the row's trailing edge does not shift */
  ck?: string;
  /** Second line under the label — rendered only when present, so noteless options stay single-line */
  note?: string;
  disabled?: boolean;
}

interface SelBaseProps {
  id?: string;
  className?: string;
  disabled?: boolean;
  /** Open the menu upward (rows where a downward menu would clip the viewport). */
  dropUp?: boolean;
  /** Wider menu for option labels that overflow the 170px base (device names). */
  wide?: boolean;
  /** Legacy data-sel attribute on the .sel container (old wireSel hook, kept 1:1). */
  dataSel?: string;
  menuClassName?: string;
}

// Options mode: text trigger + option list — the settings-pages Sel.
interface SelOptionsProps extends SelBaseProps {
  label: ReactNode;
  options: SelOption[];
  onPick: (v: string) => void;
  value?: string | null;
}

// Children mode: arbitrary trigger button + arbitrary menu children, picking by
// delegation on the clicked .mi element (the McpPage generic dropdown). The
// callback is named onPickMi (not onPick) so the two modes' props never share a
// field with different signatures — that union would break contextual typing of
// the inline onPick lambdas at the call sites.
interface SelChildrenProps extends SelBaseProps {
  btnClassName?: string;
  btnTitle?: string;
  btnChildren?: ReactNode;
  /** Value-displaying triggers expand in place; icon/action triggers keep the normal popover. */
  inPlace?: boolean;
  menuId?: string;
  children?: ReactNode;
  onPickMi: (mi: HTMLElement) => void;
}

export type SelProps = SelOptionsProps | SelChildrenProps;

// Single implementation for every settings dropdown; the menu stays mounted and is toggled
// with the .open class (.menu is display:none while closed, so visibility matches the
// conditional-rendering variants it replaces).
export function Sel(props: SelProps) {
  const [open, setOpen] = useState(false);
  useDropdownClose(open, () => setOpen(false));
  const selRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inPlace = !("onPickMi" in props) || props.inPlace === true;
  // Only value-displaying triggers expand in place. Icon/action menus keep their normal position,
  // animation and trigger; sizing them to their menu would also turn an icon into a wide button.
  useLayoutEffect(() => {
    if (!inPlace || !open || !selRef.current || !menuRef.current) return;
    anchorMenuToSelection(selRef.current, menuRef.current);
  }, [open, inPlace]);
  useLayoutEffect(() => {
    if (inPlace && selRef.current && menuRef.current) sizeTriggerToMenu(selRef.current, menuRef.current);
  });
  const cls =
    "sel" +
    (inPlace ? " sel-value" : "") +
    (props.disabled ? " disabled" : "") +
    (props.dropUp ? " sel-up" : "") +
    (props.wide ? " sel-wide" : "") +
    (props.className ? ` ${props.className}` : "");
  const menuCls = "menu" + (props.menuClassName ? ` ${props.menuClassName}` : "") + (open ? " open" : "");
  if ("children" in props) {
    const { btnClassName, btnTitle, btnChildren, menuId, children, onPickMi } = props as SelChildrenProps;
    return (
      <div
        className={cls}
        ref={selRef}
        id={props.id}
        data-sel={props.dataSel}
        onClick={(e) => {
          if (props.disabled) return;
          e.stopPropagation();
          setOpen(!open);
        }}
      >
        <button type="button" className={btnClassName} title={btnTitle}>
          {btnChildren}
        </button>
        <div
          id={menuId}
          ref={menuRef}
          className={menuCls}
          onClick={(e) => {
            e.stopPropagation();
            const mi = (e.target as HTMLElement).closest(".mi") as HTMLElement | null;
            if (!mi || mi.classList.contains("disabled")) return;
            setOpen(false);
            onPickMi(mi);
          }}
        >
          {children}
        </div>
      </div>
    );
  }
  // The "children" check above only narrows the true branch (children is an
  // optional property), so the options branch reads through an explicit cast.
  const { label, options, onPick, value } = props as SelOptionsProps;
  return (
    <div
      className={cls}
      ref={selRef}
      id={props.id}
      data-sel={props.dataSel}
      onClick={(e) => {
        if (props.disabled) return;
        e.stopPropagation();
        setOpen(!open);
      }}
    >
      {label} <Icon name="caret" size={14} className="caret-svg" />
      <div className={menuCls} ref={menuRef}>
        {options.map((o) => (
          <div
            key={o.v}
            className={
              "mi" +
              (o.disabled ? " disabled" : "") +
              ((value != null && o.v === value) || o.ck ? " on" : "")
            }
            onClick={(e) => {
              e.stopPropagation();
              if (o.disabled) return;
              setOpen(false);
              onPick(o.v);
            }}
          >
            {/* ✕ for unavailable options, otherwise the checkmark; empty keeps the slot so the row's trailing edge does not shift */}
            <span className="mi-ck">{o.disabled ? <Icon name="xmark" size={12} /> : o.ck ? <Icon name="check" size={14} /> : null}</span>
            <span className="mi-tx">
              <span className="mi-tt">{o.label}</span>
              {o.note && <span className="mi-note">{o.note}</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Srow({ title, desc, descTitle, cls, dataKey, children }: {
  title: ReactNode;
  desc?: ReactNode;
  /** Tooltip for `desc` when the row truncates it. */
  descTitle?: string;
  cls?: string;
  /** Settings-search scroll hook (data-key attribute). */
  dataKey?: string;
  children?: ReactNode;
}) {
  return (
    <div className={"srow set-row" + (cls ? ` ${cls}` : "")} data-key={dataKey}>
      <div className="srow-tx">
        <b>{title}</b>
        {desc != null && <span title={descTitle}>{desc}</span>}
      </div>
      <div className="srow-ctl">{children}</div>
    </div>
  );
}

// Window chrome shared by the skills / MCP / hooks create-edit flows: back button, title +
// subtitle, right-aligned actions. The body stays the page's own set-card so each page keeps
// its field language while the chrome stays identical.
export function EditWindowHead({ title, sub, onBack, children }: {
  title: ReactNode;
  sub?: string;
  onBack: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="set-edit-head">
      <button type="button" className="icon-btn set-edit-back" title={t("settingsPage.shared.back")} onClick={onBack}>
        <span><Icon name="back" size={17} /></span>
      </button>
      <div className="set-edit-tt">
        <div className="set-edit-title">{title}</div>
        {sub ? <div className="set-edit-sub" title={sub}>{sub}</div> : null}
      </div>
      {children ? <div className="set-edit-actions">{children}</div> : null}
    </div>
  );
}

// One labelled row of the shared form language (css/shared/form-layout.css); every create
// page uses these rows so the forms read like the main-column automation editor.
export function FormRow({ label, hint, children }: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="frm-row">
      <div className="frm-label">
        <strong>{label}</strong>
        {hint ? <span className="frm-hint">{hint}</span> : null}
      </div>
      <div className="frm-ctl">{children}</div>
    </div>
  );
}
