// Headerbar double-click maximize smoke: verifies that dedicated header bars
// (.chat-head, .sp-head, .side-head) and their empty spacers (.sp, .rtabs) pass
// Tauri's drag-region check on double clicks, while full-height drag containers
// allow double-click maximize only in the top header strip and never swallow
// double-click events originating from child page content.
// Usage: OMP_PROFILE=omp-desktop-test bun scripts/smoke-headerbar-maximize.tsx
import { strict as assert } from "node:assert";
import { createElement, act } from "react";
import { createRoot } from "react-dom/client";
import { createSmokeWindow } from "./ui-smoke-env";

const window = createSmokeWindow();
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const { initI18n } = await import("../ui-src/i18n");
await initI18n("zh-CN");
const { useAppStore } = await import("../ui-src/store");
const { onMessage } = await import("../ui-src/store/ws");
const { headerbarDoubleClickOnly } = await import("../ui-src/lib/titlebar-drag");
const { default: MainHeader } = await import("../ui-src/components/main/MainHeader");
const { default: RightPanel } = await import("../ui-src/components/main/right/RightPanel");

// Mirror Tauri 2.12.1 window/scripts/drag.js isDragRegion logic for bare/true/false/deep attrs.
const CLICKABLE_TAGS = new Set(["A", "BUTTON", "INPUT", "SELECT", "TEXTAREA", "LABEL", "SUMMARY"]);
const INTERACTIVE_ROLES = new Set(["button", "link", "menuitem", "tab", "checkbox", "radio", "switch", "option"]);

function isClickableElement(el: HTMLElement): boolean {
  const ce = el.getAttribute("contenteditable");
  const ti = el.getAttribute("tabindex");
  const role = el.getAttribute("role");
  return (
    CLICKABLE_TAGS.has(el.tagName) ||
    (ce !== null && ce !== "false") ||
    (ti !== null && ti !== "-1") ||
    (role !== null && INTERACTIVE_ROLES.has(role))
  );
}

function isTauriDragRegion(target: EventTarget | null): boolean {
  const path: HTMLElement[] = [];
  let cur = target as HTMLElement | null;
  while (cur) {
    if (cur instanceof window.HTMLElement) path.push(cur);
    cur = cur.parentElement;
  }
  for (const el of path) {
    const attr = el.getAttribute("data-tauri-drag-region");
    if (isClickableElement(el) && attr === null) return false;
    if (attr === null) continue;
    if (attr === "false") return false;
    if (attr === "deep") return true;
    if (attr === "" || attr === "true") return el === path[0];
  }
  return false;
}

function dispatchDoubleClick(el: Element, clientY: number): { downHits: number; upHits: number; dragAtDown: boolean; dragAtUp: boolean } {
  let downHits = 0;
  let upHits = 0;
  let dragAtDown = false;
  let dragAtUp = false;
  const onDown = (e: Event) => {
    const me = e as MouseEvent;
    if (me.detail === 2) {
      downHits += 1;
      dragAtDown = isTauriDragRegion(me.target);
    }
  };
  const onUp = (e: Event) => {
    const me = e as MouseEvent;
    if (me.detail === 2) {
      upHits += 1;
      dragAtUp = isTauriDragRegion(me.target);
    }
  };
  document.addEventListener("mousedown", onDown);
  document.addEventListener("mouseup", onUp);
  try {
    el.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0, detail: 2, clientY }) as unknown as Event);
    el.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true, button: 0, detail: 2, clientY }) as unknown as Event);
  } finally {
    document.removeEventListener("mousedown", onDown);
    document.removeEventListener("mouseup", onUp);
  }
  return { downHits, upHits, dragAtDown, dragAtUp };
}

useAppStore.setState({ send: () => {}, zoomLevel: 1 });
onMessage({ type: "session_created", sessionId: "s1", path: "/test/proj/s1.jsonl", cwd: "/test/proj", model: null, thinking: "auto", isGit: true });

const host = document.createElement("div");
document.body.append(host);
const root = createRoot(host);

try {
  // 1. MainHeader: .chat-head and its .sp spacer must allow double-click maximize, buttons must not.
  await act(async () => root.render(createElement(MainHeader)));
  const chatHead = host.querySelector(".chat-head") as HTMLElement | null;
  const chatSpacer = host.querySelector(".chat-head > .sp") as HTMLElement | null;
  const chatBtn = host.querySelector(".chat-head button") as HTMLElement | null;
  assert(chatHead && chatSpacer && chatBtn, "MainHeader should render .chat-head, .sp, and a button");

  const rHead = dispatchDoubleClick(chatHead, 20);
  assert.equal(rHead.downHits, 1, ".chat-head mousedown(detail=2) should reach document");
  assert.equal(rHead.upHits, 1, ".chat-head mouseup(detail=2) should reach document");
  assert.equal(rHead.dragAtDown && rHead.dragAtUp, true, ".chat-head should match Tauri drag region");

  const rSpacer = dispatchDoubleClick(chatSpacer, 20);
  assert.equal(rSpacer.downHits, 1, ".chat-head > .sp mousedown(detail=2) should reach document");
  assert.equal(rSpacer.upHits, 1, ".chat-head > .sp mouseup(detail=2) should reach document");
  assert.equal(rSpacer.dragAtDown && rSpacer.dragAtUp, true, ".chat-head > .sp empty space should match Tauri drag region");

  const rBtn = dispatchDoubleClick(chatBtn, 20);
  assert.equal(rBtn.dragAtDown || rBtn.dragAtUp, false, "button inside .chat-head must not trigger maximize");

  // 2. RightPanel: .sp-head and .rtabs blank strip must allow double-click maximize, tab buttons must not.
  useAppStore.setState({ rightTabs: ["terminal"], rightTab: "terminal" });
  await act(async () => root.render(createElement(RightPanel, { collapsed: false })));
  const spHead = host.querySelector(".sp-head") as HTMLElement | null;
  const rtabs = host.querySelector(".sp-head .rtabs") as HTMLElement | null;
  const rtab = host.querySelector(".sp-head .rtab") as HTMLElement | null;
  assert(spHead && rtabs && rtab, "RightPanel should render .sp-head, .rtabs, and .rtab");

  const rSpHead = dispatchDoubleClick(spHead, 20);
  assert.equal(rSpHead.downHits, 1);
  assert.equal(rSpHead.upHits, 1);
  assert.equal(rSpHead.dragAtDown && rSpHead.dragAtUp, true, ".sp-head should match Tauri drag region");

  const rTabs = dispatchDoubleClick(rtabs, 20);
  assert.equal(rTabs.downHits, 1);
  assert.equal(rTabs.upHits, 1);
  assert.equal(rTabs.dragAtDown && rTabs.dragAtUp, true, ".rtabs empty space should match Tauri drag region");

  const rTab = dispatchDoubleClick(rtab, 20);
  assert.equal(rTab.dragAtDown || rTab.dragAtUp, false, "tab button must not trigger maximize");

  // 3. Full-height drag container gating via headerbarDoubleClickOnly.
  function FullPageFixture() {
    return createElement(
      "div",
      { id: "stage-card", "data-tauri-drag-region": "", ...headerbarDoubleClickOnly },
      createElement(
        "div",
        { id: "stage-page", "data-tauri-drag-region": "", ...headerbarDoubleClickOnly },
        createElement("p", { id: "page-text" }, "Page body text"),
      ),
    );
  }
  await act(async () => root.render(createElement(FullPageFixture)));
  const stageCard = host.querySelector("#stage-card") as HTMLElement;
  const stagePage = host.querySelector("#stage-page") as HTMLElement;
  const pageText = host.querySelector("#page-text") as HTMLElement;
  stageCard.getBoundingClientRect = () => ({ top: 0, bottom: 600, left: 0, right: 1000, width: 1000, height: 600, x: 0, y: 0, toJSON() {} });

  // Inside top 40px strip -> reaches document and matches drag region.
  const rTopPage = dispatchDoubleClick(stagePage, 24);
  assert.equal(rTopPage.downHits, 1, "top header strip of #stage-page should reach document");
  assert.equal(rTopPage.upHits, 1, "top header strip of #stage-page should reach document on mouseup");
  assert.equal(rTopPage.dragAtDown && rTopPage.dragAtUp, true);

  const rTopCard = dispatchDoubleClick(stageCard, 24);
  assert.equal(rTopCard.downHits, 1, "top header strip of #stage-card should reach document");
  assert.equal(rTopCard.dragAtDown && rTopCard.dragAtUp, true);

  // Below header strip (body empty space) -> suppressed before reaching document.
  const rBodyEmpty = dispatchDoubleClick(stagePage, 220);
  assert.equal(rBodyEmpty.downHits, 0, "body area of #stage-page must suppress double-click maximize (mousedown)");
  assert.equal(rBodyEmpty.upHits, 0, "body area of #stage-page must suppress double-click maximize (mouseup)");

  // Child text in body -> reaches document (does not break selection/annotation listeners) and is not a drag region.
  const rBodyText = dispatchDoubleClick(pageText, 220);
  assert.equal(rBodyText.downHits, 1, "child text double-click must still reach document");
  assert.equal(rBodyText.upHits, 1, "child text double-click mouseup must still reach document");
  assert.equal(rBodyText.dragAtDown || rBodyText.dragAtUp, false, "child text must not trigger maximize");

  // Zoom scaling: at 1.5x zoom, header strip bottom moves to 40 * 1.5 = 60px.
  useAppStore.setState({ zoomLevel: 1.5 });
  const rZoomedIn = dispatchDoubleClick(stagePage, 55);
  assert.equal(rZoomedIn.downHits, 1, "zoomed header strip (y=55 <= 60) should allow maximize");
  const rZoomedOut = dispatchDoubleClick(stagePage, 65);
  assert.equal(rZoomedOut.downHits, 0, "below zoomed header strip (y=65 > 60) should suppress maximize");

  console.log("PASS: headerbar double-click maximize smoke passed");
} finally {
  await act(async () => root.unmount());
  host.remove();
  await window.happyDOM.abort();
}
process.exit(0);
