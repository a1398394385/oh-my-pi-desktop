// Shared model-picker family: useCascadeFlyout (the hover-cascade state machine shared with the
// composer model menu) plus the two settings pickers — EnabledModelPicker (pool = host-enabled
// chat models, `exclude` hides already-picked ids) and ConfiguredModelPicker (pool = the model
// catalog, disabled entries included, since role values may point at a disabled entry).
// Both portal their menus to body as fixed overlays (Pick parity) so the enclosing scroll
// surfaces (.aued, #setBody, .rb-scroll) cannot clip them; the coordinate rules live next to the
// effects that compute them.
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useAppStore, effZoom } from "../store";
import type { TimerHandle } from "../store";
import type { ModelCaps } from "../store/models";
import Icon from "../Icon";
import { claimDropdown, releaseDropdown } from "../lib/dropdownExclusive";
import { armMarquee } from "./shared/models/marquee";

// Catalog model entry (modelCatalog field, landed from the models_catalog reply; fields sent by host)
export interface CatalogModel {
  id: string;
  name: string;
  provider: string;
  enabled: boolean;
  // Catalog kind (host modelCatalog; absent in older frames = chat, the catalog default)
  kind?: string;
  // Native/delegated web-search grounding axis (sent only when true); gates chat models in the WEB role menu
  webSearch?: boolean;
  context?: number | null;
  vision?: boolean;
  authSource?: string; // "cred" discovered via login / "config" hand-written in models.yml
  cred?: boolean; // stored credentials exist: logout button / account rows
}

export type CascadeModel = { id: string; name: string; provider: string; caps?: ModelCaps };

// A flat first-level row pinned above the provider cascade
export type PinnedRow = { key: string; label: ReactNode; sub?: ReactNode; onPick: () => void };

/**
 * Two-level cascade state machine, extracted from the composer model menu:
 * provider-row switch carries a 180ms hover-intent delay (the pointer cutting
 * diagonally through middle rows toward the flyout does not steal focus; dwelling
 * long enough switches the provider; clicking still expands/collapses immediately),
 * the flyout closes with a 150ms grace period after mouseleave.
 */
export function useCascadeFlyout() {
  const [flyProv, setFlyProv] = useState<string | null>(null);
  const hideT = useRef<TimerHandle | undefined>(undefined); // flyout close grace
  const switchT = useRef<TimerHandle | undefined>(undefined); // row-switch hover-intent delay
  useEffect(() => () => { clearTimeout(hideT.current); clearTimeout(switchT.current); }, []);

  const clearTimers = () => {
    clearTimeout(hideT.current);
    clearTimeout(switchT.current);
  };

  // Spread onto a level-1 provider(-like) row
  const provRowProps = (key: string) => ({
    onMouseEnter: () => {
      clearTimeout(hideT.current);
      if (key === flyProv) return;
      clearTimeout(switchT.current);
      switchT.current = setTimeout(() => setFlyProv(key), 180);
    },
    onMouseLeave: () => clearTimeout(switchT.current),
    onClick: (e: ReactMouseEvent) => {
      e.stopPropagation();
      clearTimers();
      setFlyProv(key === flyProv ? null : key);
    },
  });

  // Spread onto the flyout itself
  const flyoutProps = {
    onMouseEnter: clearTimers,
    onMouseLeave: () => {
      clearTimeout(hideT.current);
      hideT.current = setTimeout(() => setFlyProv(null), 150);
    },
  };

  return { flyProv, setFlyProv, provRowProps, flyoutProps, clearTimers };
}

// Capability badges at model-row tails: chips for prompt-cache keepalive / built-in web
// search / image generation, rendered only for axes the host actually reports
export function CapBadges({ caps }: { caps: ModelCaps | undefined }) {
  const { t } = useTranslation();
  if (!caps) return null;
  const badges: string[] = [];
  if ((caps.promptCache ?? 0) > 0) badges.push(t("compExt.capCache"));
  if (caps.webSearch) badges.push(t("compExt.capWeb"));
  if (caps.imageGen) badges.push(t("compExt.capImg"));
  if (badges.length === 0) return null;
  return (
    <>
      {badges.map((label) => (
        <span className="cap-b" key={label}>{label}</span>
      ))}
    </>
  );
}

// Flyout model row: check mark + display name (+ capability badges when the pool
// carries them). `highlight` adds the settings-menu .on background (the composer
// menu marks the current model with the check only)
function ModelRow({
  m, selectedId, highlight, onPick,
}: {
  m: CascadeModel;
  selectedId?: string;
  highlight?: boolean;
  onPick: (id: string) => void;
}) {
  const on = selectedId === m.id;
  return (
    <div
      className={"mi" + (highlight && on ? " on" : "")}
      data-model={m.id}
      key={m.id}
      onClick={(e) => { e.stopPropagation(); onPick(m.id); }}
    >
      <span className="ck">{on ? "✓" : ""}</span>
      {/* the name rides inside .mi-name so a squeezed flyout can scroll it on hover */}
      <span className="mi-name"><span className="mq-run">{m.name}</span></span>
      <CapBadges caps={m.caps} />
    </div>
  );
}

// Host-delivered ids look like "provider/modelId", so the provider is the id prefix
function groupByProvider<T extends { provider: string }>(models: ReadonlyArray<T>): Map<string, T[]> {
  const byProv = new Map<string, T[]>();
  for (const m of models) {
    if (!byProv.has(m.provider)) byProv.set(m.provider, []);
    byProv.get(m.provider)!.push(m); // the has() on the previous line guarantees the group exists
  }
  return byProv;
}

/**
 * Settings-surface picker shell: .sel trigger + level-1 menu (pinned rows above the
 * provider cascade) + hover flyout. Both menus portal to body (fixed overlay) so they
 * stay fully visible over any scroll container; the flyout is a sibling of the level-1
 * menu rather than its child — .menu.model can carry overflow-y:auto which would clip
 * absolutely positioned children. Widths unified by .mp-role-sel / .mp-role-menu.
 */
function SettingsCascadePicker({
  label, disabled, selClassName, menuClassName, pinnedRows, models, selectedId, emptyText, onPick,
}: {
  label: ReactNode;
  disabled?: boolean;
  selClassName?: string;
  // Level-1 menu base classes; default is the settings cascade look, overridable for flat dropdowns
  menuClassName?: string;
  pinnedRows?: ReadonlyArray<PinnedRow>;
  models: ReadonlyArray<CascadeModel>;
  // Model id marked ✓ in the flyout (role value; keepalive adds nothing)
  selectedId?: string;
  // Row shown when the menu has no rows at all (quick-switch "nothing left to add")
  emptyText?: ReactNode;
  // Model-row pick handler; omitted = no provider cascade (pinned-only dropdown)
  onPick?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { flyProv, setFlyProv, provRowProps, flyoutProps, clearTimers } = useCascadeFlyout();
  const selRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>()); // prov -> provider row element (for flyout top alignment)

  // Close on click outside the selector
  useEffect(() => {
    if (!open) return undefined;
    const close = () => {
      clearTimers();
      setOpen(false);
      setFlyProv(null);
    };
    claimDropdown(close);
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node | null;
      // menus portal to body — they are no longer inside selRef's subtree
      if (
        !selRef.current?.contains(t) &&
        !menuRef.current?.contains(t) &&
        !flyRef.current?.contains(t)
      ) {
        close();
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      releaseDropdown(close);
    };
  }, [open]);

  // Level-1 placement: portal to body (fixed) so the menu is never clipped by the
  // enclosing scroll surface (.aued, #setBody, .rb-scroll). Drops under the trigger,
  // flipping up only when the viewport bottom edge leaves no room (Pick parity,
  // including the zoom coordinate compensation).
  useLayoutEffect(() => {
    const sel = selRef.current;
    const menu = menuRef.current;
    if (!open || !sel || !menu) return undefined;
    const z = effZoom();
    (menu.style as CSSStyleDeclaration & { zoom: string }).zoom = String(z);
    const sr = sel.getBoundingClientRect();
    const mr = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(sr.left, window.innerWidth - mr.width - 8));
    let top = sr.bottom + 6;
    if (top + mr.height > window.innerHeight - 8 && sr.top - mr.height - 6 > 8) {
      top = sr.top - mr.height - 6;
    }
    menu.style.left = left / z + "px";
    menu.style.top = top / z + "px";
    return undefined;
  }, [open]);

  // Flyout coordinates: fixed alongside the portaled level-1 menu (the old #setBody clamp is gone).
  // Defaults to opening upward, bottom edge aligned with the provider row (±5 makes the last row
  // line up); with too little room above it flips to top-anchored growing downward when more room
  // remains below — long model lists stay visible instead of clamping to a few rows — capping
  // height and scrolling internally on the tighter side. It sits 2px right of the level-1 menu and
  // is squeezed, not flipped back over it, when the viewport leaves no room.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const fly = flyRef.current;
    if (!open || !flyProv || !menu || !fly) return undefined;
    const row = rowRefs.current.get(flyProv);
    if (!row) return undefined;
    const z = effZoom();
    (fly.style as CSSStyleDeclaration & { zoom: string }).zoom = String(z);
    fly.style.maxHeight = "";
    fly.style.overflowY = "";
    fly.style.maxWidth = "";
    fly.style.minWidth = "";
    void fly.offsetHeight; // flush the cleared inline min-width so the CSS floor is what gets read below
    fly.style.top = "auto";
    fly.style.bottom = "auto";
    const rowRect = row.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    // viewport-px rects → layout px (the flyout carries zoom) so they compare against offsetHeight
    const availAbove = Math.round((rowRect.bottom - 8) / z);
    const availBelow = Math.round((window.innerHeight - 8 - rowRect.top) / z);
    // bottom anchor in viewport space: distance from the viewport bottom to the row's bottom (+5)
    const bottomAnchor = window.innerHeight - rowRect.bottom - 5;
    if (fly.offsetHeight > availAbove - 4) {
      if (availBelow > availAbove) {
        // Not enough room above: anchor the flyout's top at the provider row's top and grow down
        fly.style.top = (rowRect.top - 5) / z + "px";
        fly.style.maxHeight = Math.max(80, availBelow) + "px";
      } else {
        fly.style.bottom = bottomAnchor / z + "px";
        fly.style.maxHeight = Math.max(80, availAbove) + "px";
      }
      fly.style.overflowY = "auto";
    } else {
      fly.style.bottom = bottomAnchor / z + "px";
    }
    // 2px of air between the level-1 menu and the flyout (they used to overlap by a border width)
    const left = menuRect.right + 2;
    // No room to the right: squeeze the flyout instead of flipping it back over the level-1 menu.
    // Clipped names then scroll on hover (armMarquee); the floor keeps a few characters readable.
    const room = Math.max(120, Math.round((window.innerWidth - 8 - left) / z));
    const cssMin = parseFloat(getComputedStyle(fly).minWidth) || 0;
    fly.style.maxWidth = room + "px";
    fly.style.minWidth = Math.min(cssMin, room) + "px";
    fly.style.left = left / z + "px";
    return undefined;
  }, [flyProv, open]);

  const groups = onPick ? groupByProvider(models) : null;
  const activeRows = groups?.get(flyProv ?? "");
  // Provider that owns the current value: level 1 marks it so the cascade shows where the
  // selection lives without opening every flyout. Values that are not a listed model id
  // (e.g. "@role") simply match nothing.
  const selProv = groups && selectedId
    ? [...groups].find(([, list]) => list.some((m) => m.id === selectedId))?.[0]
    : undefined;
  const menuEmpty = !groups && (!pinnedRows || pinnedRows.length === 0);

  const pick = (id: string) => {
    onPick?.(id);
    setOpen(false);
    setFlyProv(null);
  };

  return (
    <div
      className={"sel mp-role-sel" + (disabled ? " disabled" : "") + (selClassName ? " " + selClassName : "")}
      role="button"
      ref={selRef}
      onClick={(e) => {
        if (disabled) return;
        e.stopPropagation();
        setOpen((v) => !v);
        if (open) setFlyProv(null);
      }}
    >
      <span>{label}</span>
      <span className="caret-svg"><Icon name="caret" size={14} /></span>
      {open &&
        createPortal(
          <div className={(menuClassName ?? "menu model mp-role-menu") + " open mp-menu-portal"} ref={menuRef}>
          {pinnedRows?.map((r) => (
            <div
              className="mi"
              key={r.key}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                setFlyProv(null);
                r.onPick();
              }}
            >
              <span className="mi-label">{r.label}</span>
              {r.sub !== undefined ? <span className="sub">{r.sub}</span> : null}
            </div>
          ))}
          {groups &&
            [...groups].map(([prov]) => (
              <div
                className={"mi prov" + (prov === flyProv ? " on" : "")}
                key={prov}
                ref={(el) => { if (el) rowRefs.current.set(prov, el); else rowRefs.current.delete(prov); }}
                {...provRowProps(prov)}
              >
                {prov}
                <span className="sub"><Icon name="chevronRight" size={14} /></span>
                <span className="ck">{prov === selProv ? "✓" : ""}</span>
              </div>
            ))}
          {menuEmpty && emptyText !== undefined ? <div className="mi empty disabled">{emptyText}</div> : null}
          </div>,
          document.body,
        )}
      {activeRows && onPick &&
        createPortal(
          <div className="menu flyout open mp-menu-portal" ref={flyRef} {...flyoutProps} onMouseOver={armMarquee}>
            {activeRows.map((m) => (
              <ModelRow key={m.id} m={m} selectedId={selectedId} highlight onPick={pick} />
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * Enabled-model selector: pool = host-enabled chat models (modelNames frame — the
 * same content as the composer model menu; synthetic providers (local/web) and
 * non-chat kinds never list here), rows carrying capability badges. `exclude`
 * hides already-picked ids; `pinnedRows` mounts a flat first-level section above
 * the provider cascade (quick-switch add lists addable chat roles there — omit
 * `onPick` for a pinned-only dropdown with no model cascade).
 */
export function EnabledModelPicker({
  label, selectedId, exclude, disabled, pinnedRows, emptyText, onPick, selClassName, menuClassName,
}: {
  label: ReactNode;
  selectedId?: string;
  exclude?: ReadonlyArray<string>;
  disabled?: boolean;
  pinnedRows?: ReadonlyArray<PinnedRow>;
  emptyText?: ReactNode;
  onPick?: (id: string) => void;
  selClassName?: string;
  menuClassName?: string;
}) {
  const modelNames = useAppStore((s) => s.modelNames);
  const modelCaps = useAppStore((s) => s.modelCaps);
  const models: CascadeModel[] = [];
  if (onPick) {
    for (const [id, name] of modelNames) {
      if (exclude?.includes(id)) continue;
      models.push({ id, name, provider: id.split("/")[0], caps: modelCaps.get(id) });
    }
  }
  return (
    <SettingsCascadePicker
      label={label}
      disabled={disabled}
      selClassName={selClassName}
      menuClassName={menuClassName}
      pinnedRows={pinnedRows}
      models={models}
      selectedId={selectedId}
      emptyText={emptyText}
      onPick={onPick}
    />
  );
}

/**
 * Configured-model selector: pool = the configured model catalog (modelCatalog
 * frame, disabled entries included — role values may point at a disabled catalog
 * entry), narrowed by `filter` (role accepted kinds / chat-only creation form).
 */
export function ConfiguredModelPicker({
  label, selectedId, filter, disabled, onPick, selClassName, menuClassName,
}: {
  label: ReactNode;
  selectedId?: string;
  filter?: (m: CatalogModel) => boolean;
  disabled?: boolean;
  onPick: (id: string) => void;
  selClassName?: string;
  // Level-1 menu base classes; override only when the trigger opts out of the
  // sm control tier, so the menu keeps matching its trigger.
  menuClassName?: string;
}) {
  const modelCatalog = useAppStore((s) => s.modelCatalog);
  const models = modelCatalog.filter((m) => !filter || filter(m));
  return (
    <SettingsCascadePicker
      label={label}
      disabled={disabled}
      selClassName={selClassName}
      menuClassName={menuClassName}
      models={models}
      selectedId={selectedId}
      onPick={onPick}
    />
  );
}
