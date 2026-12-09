// Detail cards clip any overlong args payload and expose one show-all toggle; short payloads
// render whole. happy-dom has no layout, so the test stubs the 4.5-row preview cap and asserts
// the clipped/expanded round-trip.
// Run: OMP_PROFILE=omp-desktop-test bun test scripts/tool-args-fold.test.ts --pool=forks --poolOptions.forks.singleFork
import { Window } from "happy-dom";
import { describe, expect, test } from "bun:test";
import type { Root } from "react-dom/client";

const ROW_PX = 18;
const win = new Window({ url: "http://localhost/" });
Object.assign(globalThis, {
  window: win, document: win.document, Node: win.Node, Element: win.Element,
  HTMLElement: win.HTMLElement, MutationObserver: win.MutationObserver,
  ResizeObserver: win.ResizeObserver,
  navigator: win.navigator, location: win.location, localStorage: win.localStorage,
  getComputedStyle: win.getComputedStyle.bind(win),
  matchMedia: ((q: string) => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as never,
  MouseEvent: win.MouseEvent, KeyboardEvent: win.KeyboardEvent, Event: win.Event,
  requestAnimationFrame: win.requestAnimationFrame.bind(win), cancelAnimationFrame: win.cancelAnimationFrame.bind(win),
});
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as Record<string, unknown>).__TAURI__ = { core: { invoke: async () => null } };
// No layout in happy-dom: the box height is its own rendered line count, which is exactly what
// the real measurement reads back from scrollHeight.
Object.defineProperty(win.HTMLElement.prototype, "scrollHeight", {
  configurable: true,
  get(this: { textContent: string | null }) { return (this.textContent || "").split("\n").length * ROW_PX; },
});
Object.defineProperty(win.HTMLElement.prototype, "clientHeight", {
  configurable: true,
  get(this: HTMLElement) {
    if (this.classList.contains("cmd-card-cmd") || this.classList.contains("cmd-card-out")) {
      if (this.parentElement?.classList.contains("detail-expanded")) return this.scrollHeight;
      return Math.min(this.scrollHeight, ROW_PX * 4.5);
    }
    return this.scrollHeight;
  },
});

const { initI18n } = await import("../ui-src/i18n");
// The language packs load lazily (lazyPackBackend), so the await is what puts the
// Chinese strings in place — without it t() hands back the raw key.
await initI18n("zh-CN");
const { useAppStore } = await import("../ui-src/store");
const { default: ToolRow } = await import("../ui-src/components/chat/ToolRow");
const { createElement, act } = await import("react");
const { createRoot } = await import("react-dom/client");

// A generic tool (no dedicated row) is the branch that renders the raw args body
function argsWithLines(lines: number) {
  const args: Record<string, string> = {};
  for (let i = 1; args && Object.keys(args).length < lines - 2; i++) args[`field${i}`] = `value${i}`;
  return args;
}

function mount(lines: number): { host: HTMLElement; root: Root } {
  useAppStore.setState({
    ws: { readyState: 1, send: () => {} } as unknown as WebSocket,
    openSessions: new Map(),
    activePath: "/tmp/fold.jsonl",
  });
  const item = {
    name: "custom_tool",
    args: argsWithLines(lines),
    intent: "probe",
    output: "done",
    cmdExpanded: true,
  } as never;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => { root.render(createElement(ToolRow, { item })); });
  return { host, root };
}

const cardOf = (host: HTMLElement) => host.querySelector(".detail-card");
const toggleOf = (host: HTMLElement) => host.querySelector<HTMLButtonElement>(".cmd-card-foot button");

describe("detail card expansion", () => {
  test("four lines or fewer render whole with no toggle", () => {
    const { host, root } = mount(4);
    expect(toggleOf(host)).toBeNull();
    act(() => root.unmount());
  });

  test("a five-line payload clips with a left-aligned show-all toggle", () => {
    const { host, root } = mount(5);
    expect(cardOf(host)?.className).not.toContain("detail-expanded");
    expect(toggleOf(host)?.textContent).toContain("展开全部");
    act(() => root.unmount());
  });

  test("the toggle expands in place and collapses back", () => {
    const { host, root } = mount(8);
    const toggle = toggleOf(host)!;
    act(() => toggle.click());
    expect(cardOf(host)?.className).toContain("detail-expanded");
    expect(toggleOf(host)?.textContent).toContain("收起全部");
    act(() => toggleOf(host)!.click());
    expect(cardOf(host)?.className).not.toContain("detail-expanded");
    expect(toggleOf(host)?.textContent).toContain("展开全部");
    act(() => root.unmount());
  });

  test("payloads beyond the old ten-line boundary also expand", () => {
    const ten = mount(10);
    expect(toggleOf(ten.host)?.textContent).toContain("展开全部");
    act(() => ten.root.unmount());
    const eleven = mount(11);
    expect(toggleOf(eleven.host)?.textContent).toContain("展开全部");
    act(() => eleven.root.unmount());
  });
});
