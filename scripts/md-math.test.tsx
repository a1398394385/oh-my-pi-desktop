// TUI math-recognition parity at the real desktop markdown surface. Presentation stays KaTeX;
// these tests assert recognition, display mode and context boundaries rather than terminal glyphs.
// Run: OMP_PROFILE=omp-desktop-test bun test scripts/md-math.test.tsx --pool=forks --poolOptions.forks.singleFork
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

function mathCount(text: string): number {
  return render(text).querySelectorAll(".katex, .katex-error").length;
}

describe("MdSurface math", () => {
  test("recognizes all four delimiters", () => {
    for (const source of ["$x^2$", "$$x^2$$", "\\(x^2\\)", "\\[x^2\\]"]) {
      expect(mathCount(source)).toBe(1);
    }
  });

  test("uses display layout for sole display spans and own-line blocks", () => {
    for (const source of ["$$x^2$$", "$$\nx^2\n$$", "\\[x^2\\]", "\\[\nx^2\n\\]"]) {
      expect(render(source).querySelectorAll(".katex-display").length).toBe(1);
    }
  });

  test("renders math in table cells", () => {
    const source = "| 单模型 | 双模型交替 |\n| --- | --- |\n| $\\sum d = Nd = I$ | $\\sum 2d \\approx 2I$ |";
    expect(mathCount(source)).toBe(2);
  });

  test("renders display math in lists and blockquotes", () => {
    expect(render("- result:\n\n  $$\n  \\begin{bmatrix} a \\\\ b \\end{bmatrix}\n  $$").querySelectorAll(".katex-display").length).toBe(1);
    expect(render("> $x$\n>\n> $$\n> y\n> $$").querySelectorAll(".katex").length).toBe(2);
    expect(render("> $$\n> y\n> $$").querySelectorAll(".katex-display").length).toBe(1);
  });

  test("recognizes bare math environments and an optional left-hand side", () => {
    expect(mathCount("\\begin{cases}\n-1 & x < 0 \\\\\n1 & x > 0\n\\end{cases}")).toBe(1);
    expect(mathCount("f(x) =\n\\begin{matrix}\na & b \\\\\nc & d\n\\end{matrix}")).toBe(1);
    expect(mathCount("\\begin{itemize}\n\\item first\n\\end{itemize}")).toBe(0);
  });

  test("keeps code and HTML blocks verbatim", () => {
    for (const source of [
      "`$x^2$`",
      "```\n$a$ and $b$\n```",
      "```tex\n\\begin{cases}x\\end{cases}\n```",
      "<div>\n$x$\n</div>",
      "<code>$x$</code>",
    ]) {
      expect(mathCount(source)).toBe(0);
    }
  });

  test("keeps currency, escaped delimiters and empty math as prose", () => {
    for (const source of [
      "$20 and $30 total",
      "$x $",
      "$ x$",
      "$x\ny$",
      "\\$x$",
      "$$ $$",
      "$$\n \n$$",
      "it costs $5, and the growth is $x^2$",
    ]) {
      expect(mathCount(source)).toBe(0);
    }
  });

  test("keeps valid math around escapes and Markdown emphasis", () => {
    expect(mathCount("$cost = \\$20$")).toBe(1);
    expect(mathCount("**$x^2$**")).toBe(1);
    expect(mathCount("use `$x^2$` literally and $y^2$ as math")).toBe(1);
  });

  test("handles CRLF, blank-line blocks and inline display spans", () => {
    expect(render("$$\r\nx\r\n$$\r\n").querySelectorAll(".katex-display").length).toBe(1);
    expect(render("\\[\r\nx\r\n\\]\r\n").querySelectorAll(".katex-display").length).toBe(1);
    expect(render("  $$\na\n\nb\n  $$").querySelectorAll(".katex-display").length).toBe(1);
    expect(render("$$ x^2 $$").querySelectorAll(".katex-display").length).toBe(1);
  });

  test("honors backslash parity and escaped closers", () => {
    expect(mathCount(String.raw`\\$x$`)).toBe(1);
    expect(mathCount(String.raw`\(a \\) b\)`)).toBe(1);
    expect(mathCount(String.raw`$$a \$$ b$$`)).toBe(1);
    expect(mathCount(String.raw`\(\)`)).toBe(1);
  });

  test("rejects unclosed and indented-code math", () => {
    expect(mathCount("$$\nunclosed\n")).toBe(0);
    expect(mathCount("    $$\nx\n    $$")).toBe(0);
  });

  test("supports starred bare environments and inline HTML siblings", () => {
    expect(mathCount("\\begin{align*}\na &= b \\\\\nc &= d\n\\end{align*}")).toBe(1);
    expect(mathCount("<span>$x$</span>")).toBe(1);
  });

  test("typesets complex LaTeX without terminal-specific glyph assertions", () => {
    const source = "$$\\frac{\\sqrt{x}}{2} + \\sum_{i=1}^n i \\approx \\textcolor{red}{y}$$";
    expect(mathCount(source)).toBe(1);
  });
});
