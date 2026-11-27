// Tauri's drag-region script toggles window maximize on a double click
// (mousedown path on Windows/Linux, mouseup path on macOS — see tauri's
// window/scripts/drag.js). Dedicated header bars (.side-head, .chat-head,
// .sp-head) let Tauri handle double clicks directly, while full-height drag
// containers (#stage-row, #stage, #sidebar, #stage-card, #stage-page, #settings,
// #setNav, #setBody) share data-tauri-drag-region for dragging and must only
// allow double-click maximize inside the top header strip so empty space in
// page bodies stays inert.
import type { MouseEvent } from "react";
import { effZoom } from "../store";

const HEADER_HEIGHT = 40;
const SHELL_GAP = 8;

function headerStripBottom(): number {
  const z = effZoom();
  const head =
    document.querySelector<HTMLElement>("#sidebar:not(.collapsed) .side-head") ??
    document.querySelector<HTMLElement>("#main .chat-head") ??
    document.querySelector<HTMLElement>("#right:not(.collapsed) .sp-head");
  if (head) {
    const rect = head.getBoundingClientRect();
    if (rect.height > 0) return rect.bottom;
  }
  const card =
    document.querySelector<HTMLElement>("#settings:not(.hidden)") ??
    document.getElementById("stage-card");
  if (card) {
    const rect = card.getBoundingClientRect();
    if (rect.height > 0) return rect.top + HEADER_HEIGHT * z;
  }
  return (SHELL_GAP + HEADER_HEIGHT) * z;
}

function stopDoubleClickOutsideHeader(e: MouseEvent) {
  // Only gate direct hits on this container (Tauri drag.js requires composedPath[0] === el
  // for bare data-tauri-drag-region); bubbling events from child content must reach document.
  if (e.detail === 2 && e.target === e.currentTarget && e.clientY > headerStripBottom()) {
    e.stopPropagation();
  }
}

/** Spread onto a full-height data-tauri-drag-region container to restrict double-click maximize to the top header strip. */
export const headerbarDoubleClickOnly = {
  onMouseDown: stopDoubleClickOutsideHeader,
  onMouseUp: stopDoubleClickOutsideHeader,
};
