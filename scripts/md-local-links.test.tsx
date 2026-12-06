// Local file links at the real desktop markdown surface: rehype-harden cannot parse
// bare project-relative hrefs ("03_previs_exports/out.mp4") and turned them into
// "[blocked]". The retag must keep them as clickable local links without leaking
// dangerous schemes.
// Run: OMP_PROFILE=omp-desktop-test bun test scripts/md-local-links.test.tsx --pool=forks --poolOptions.forks.singleFork
import { beforeAll, describe, expect, test } from "bun:test";
import { Window } from "happy-dom";

const window = new Window({ url: "http://localhost/?preview=1" });
Object.assign(globalThis, {
  window,
  document: window.document,
  localStorage: window.localStorage,
  navigator: window.navigator,
  location: window.location,
  URLSearchParams: window.URLSearchParams,
  MutationObserver: window.MutationObserver,
  getComputedStyle: window.getComputedStyle.bind(window),
  Node: window.Node,
  Element: window.Element,
  HTMLElement: window.HTMLElement,
  Document: window.Document,
  DocumentFragment: window.DocumentFragment,
  Text: window.Text,
  Range: window.Range,
  Event: window.Event,
  CustomEvent: window.CustomEvent,
  requestAnimationFrame: (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0),
});
globalThis.matchMedia = window.matchMedia.bind(window);
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

let render: (text: string) => HTMLElement;

beforeAll(async () => {
  // These modules touch browser globals during evaluation, so static imports would run before the DOM setup above.
  const React = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const MdSurface = (await import("../ui-src/components/chat/MdSurface")).default;
  render = (text) => {
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(React.createElement(MdSurface, { text }));
    return host;
  };
});

describe("MdSurface local links", () => {
  test("a bare project-relative file link is rendered, not blocked", () => {
    const host = render("[Previs](03_previs_exports/scene_04_previs_24fps.mp4)");
    expect(host.textContent).not.toContain("[blocked]");
    const link = host.querySelector("a.md-link");
    expect(link?.textContent).toContain("Previs");
    expect(link?.getAttribute("title")).toBe("03_previs_exports/scene_04_previs_24fps.mp4");
    // No navigation href: the click opens the path in its default app.
    expect(link?.getAttribute("href")).toBeNull();
  });

  test("explicit relative, root and file: links stay local", () => {
    const cases: Array<[href: string, title: string]> = [
      ["./out/video.mp4", "./out/video.mp4"],
      ["/tmp/out.mp4", "/tmp/out.mp4"],
      ["file:///F:/out/video.mp4", "F:/out/video.mp4"],
      ["F:/out/video.mp4", "F:/out/video.mp4"],
    ];
    for (const [href, title] of cases) {
      const host = render(`[video](${href})`);
      expect(host.textContent).not.toContain("[blocked]");
      expect(host.querySelector("a.md-link")?.getAttribute("title")).toBe(title);
    }
  });

  test("web and mail links keep their normal link handling", () => {
    const host = render("[site](https://example.com/a) [mail](mailto:a@example.com)");
    expect(host.textContent).not.toContain("[blocked]");
    const links = [...host.querySelectorAll("a.md-link")];
    expect(links.map((a) => a.textContent)).toEqual(["site", "mail"]);
    // mdComponents.a drops href (clicks route through onClick), so a title here would
    // mean the node was misclassified as a local file link.
    expect(links.map((a) => a.getAttribute("title"))).toEqual([null, null]);
  });

  test("dangerous schemes never survive as clickable hrefs", () => {
    const host = render("[x](javascript:alert(1)) [y](data:text/html,hi)");
    for (const a of host.querySelectorAll("a")) {
      const href = a.getAttribute("href") ?? "";
      expect(href.startsWith("javascript:") || href.startsWith("data:")).toBe(false);
    }
  });
});
