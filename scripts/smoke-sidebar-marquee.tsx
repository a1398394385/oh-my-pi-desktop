// Session-row title billboard (SessionRow .tt): the hover sweep armed by armMarquee, the slot
// rebuild that drops a stale measurement once the text is replaced, and the measurement skip
// while the title-slot slide is running. happy-dom has no layout, so each clipped cell
// describes itself through clientWidth/scrollWidth getters.
// Run: OMP_PROFILE=omp-desktop-test bun scripts/smoke-sidebar-marquee.tsx
import { strict as assert } from "node:assert";
import { createElement, act } from "react";
import { createRoot } from "react-dom/client";
import { createSmokeWindow } from "./ui-smoke-env";
const window = createSmokeWindow();
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const { default: SessionRow } = await import("../ui-src/components/main/sidebar/SessionRow");
const { useAppStore } = await import("../ui-src/store");
const { initI18n } = await import("../ui-src/i18n");
await initI18n();
const host = document.createElement("div");
document.body.append(host);
const root = createRoot(host);

const TITLE = "A session title long enough to be clipped by the sidebar row";
const long = { path: "/repo/sessions/long.jsonl", id: "long", title: TITLE };
const short = { path: "/repo/sessions/short.jsonl", id: "short", title: "Short" };
const callbacks = { onRenameStart() {}, onRenameDone() {}, onDelete() {}, onContext() {} };
const mount = async (s: typeof long) => { await act(async () => root.render(createElement(SessionRow, { s, rowKey: "k", ...callbacks }))); };
const tt = () => host.querySelector<HTMLElement>(".tt")!;
const size = (cell: HTMLElement, clientWidth: number, scrollWidth: number) => {
  Object.defineProperties(cell, { clientWidth: { value: clientWidth, configurable: true }, scrollWidth: { value: scrollWidth, configurable: true } });
};
const hover = async (cell: HTMLElement) => {
  await act(async () => cell.querySelector(".mq-run")!.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true })));
};
const settled = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 400)); });

await mount(long);
assert.equal(host.querySelector(".tt-next > .mq-run")?.textContent, TITLE);
size(tt(), 200, 320);
await hover(tt());
assert(tt().classList.contains("mq"));
assert.equal(tt().style.getPropertyValue("--mq"), "-120px");
assert.equal(tt().style.getPropertyValue("--mq-t"), "2.00s");
console.log("✓ clipped title arms on hover with the measured travel");

await mount(short);
size(tt(), 200, 150);
await hover(tt());
assert(!tt().classList.contains("mq"));
assert.equal(tt().style.getPropertyValue("--mq"), "0px");
console.log("✓ a title that fits never sweeps");

// The unload notice replaces the long title under a resting pointer. While the outgoing line
// slides, a mouseover finds the two sliding layers in .tt's scrollWidth: it must not measure.
await mount(long);
size(tt(), 200, 320);
await hover(tt());
assert(tt().classList.contains("mq"));
const armed = tt();
await act(async () => useAppStore.setState({ unloadedPaths: new Set([long.path]) }));
assert.notEqual(tt(), armed);
assert.equal(host.querySelector(".tt-prev")?.textContent, TITLE);
assert(host.querySelector(".tt-next")?.classList.contains("sliding"));
size(tt(), 200, 575);
await hover(tt());
assert(!tt().classList.contains("mq"));
assert.equal(tt().style.getPropertyValue("--mq"), "");
console.log("✓ replaced text drops the stale sweep; no measurement during the slide");
await settled();
assert.equal(host.querySelector(".tt-prev"), null);
size(tt(), 200, 150);
await hover(tt());
assert(!tt().classList.contains("mq"));
assert.equal(tt().style.getPropertyValue("--mq"), "0px");
console.log("✓ the short unload notice never sweeps once the slide is over");

await act(async () => root.unmount());
await window.happyDOM.abort();
