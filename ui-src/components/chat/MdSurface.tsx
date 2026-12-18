// The single entry every markdown-rendering surface goes through: streamdown + cjk/code/math
// plugins is the web-native equivalent of the TUI's self-contained markdown core
// (tui/src/components/markdown.ts). The engine config used to be duplicated verbatim at three
// call sites, so unifying it here keeps every surface on one parsing/rendering pipeline.
// Visual semantics live in CSS on the wrapper class chain (ui/css/shared/markdown.css); surfaces
// needing their own font size or page height set them in their domain CSS (e.g. .cmd-card-cmd.task-md).
import { createElement, isValidElement, useMemo, useState, useEffect, type JSX, type MouseEvent as ReactMouseEvent } from "react";
import { CodeBlock, Streamdown, defaultRehypePlugins, useIsCodeFenceIncomplete, type Components } from "streamdown";
import { cjk } from "@streamdown/cjk";
import { createMathPlugin } from "@streamdown/math";
import type * as mermaidNs from "@streamdown/mermaid";
import type { DiagramPlugin } from "@streamdown/mermaid";
import type { Viz } from "@viz-js/viz";
import Icon from "../../Icon";
import { fileTypeIcon } from "../../../ui/icons";
import { t } from "../../i18n";
import { useAppStore, send as sendToHost } from "../../store";
import { CODE_PLUGINS, resolvePluginKey, type CodePluginKey } from "../../lib/code-plugin-registry";
import { getThemeById } from "../../theme-registry";
import { FileChip, openExternal, openImagePathPanel, openInBrowser } from "./parts";
import { modDown } from "../../platform";
import { useCopyFeedback } from "../main/sidebar/util";
import { IMAGE_EXTS } from "./util";
import { fixStrongAutolink } from "./strong-autolink";
import { normalizeMathDelimiters, remarkMath } from "./math";

// Reads html[data-theme] (the resolved theme: "dark"/"light"/"midnight"/etc.) rather than
// uiPrefs.theme (which may be "system"), so the plugin matches the theme actually displayed.
function useActiveCodePlugin() {
  const [pluginKey, setPluginKey] = useState<CodePluginKey>(() =>
    resolvePluginKey(document.documentElement.dataset.theme || "dark")
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      const concreteTheme = document.documentElement.dataset.theme || "dark";
      const newKey = resolvePluginKey(concreteTheme);
      setPluginKey(newKey);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  return pluginKey;
}

const CODE_LANGUAGE_EXTENSIONS: Record<string, string> = {
  javascript: "js",
  typescript: "ts",
  python: "py",
  rust: "rs",
  shell: "sh",
  bash: "sh",
  yaml: "yml",
  markdown: "md",
  plaintext: "txt",
  text: "txt",
};

// Element props plus the hast `node` react-markdown attaches (a non-DOM attribute): callers
// destructure it away before spreading the rest onto the element.
type ElProps<K extends keyof JSX.IntrinsicElements> = JSX.IntrinsicElements[K] & { node?: unknown };

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

// rehype-harden's image check accepts http(s) and "/"-prefixed sources only: a bare
// project-relative "dir/pic.png" fails its URL parse and streamdown replaces the image with a
// blocked-image text node instead of the clickable file chip. Retag local images between the
// sanitize and harden passes; remote/data/blob sources keep the default chain untouched.
function retagLocalImages(node: HastNode): void {
  if (node.type === "element" && node.tagName === "img") {
    const src = node.properties?.src;
    if (typeof src === "string" && !/^(https?:|data:|blob:)/i.test(src)) node.tagName = "localimg";
  }
  for (const child of node.children ?? []) retagLocalImages(child);
}

// rehype-harden only parses relative links with an explicit "/", "./" or "../" prefix;
// a bare project-relative href ("03_previs_exports/out.mp4") becomes null and the
// indicator policy appends " [blocked]". The image retag above has the same escape
// hatch; links need their own. scheme-less hrefs, file: and Windows drives are local
// (single-letter "C:" does not match the scheme regex); anchors and protocol-relative
// URLs stay links, and every real scheme keeps its own handling (javascript:/data:
// stay blocked by harden).
function isLocalFileHref(href: string): boolean {
  if (!href || href.startsWith("#") || href.startsWith("//")) return false;
  const scheme = href.match(/^([a-z][a-z0-9+.-]+):/i)?.[1]?.toLowerCase();
  return scheme ? scheme === "file" : true;
}

// rehype-sanitize strips file: hrefs (file is outside its protocol allowlist) before
// the retag can see them, and it rebuilds nodes, so a reference captured earlier is
// useless. Rewrite file: to the plain path before sanitize; a scheme-less path passes
// the protocol check and the retag below can classify every local link by href alone.
function normalizeLocalHrefs(node: HastNode): void {
  if (node.type === "element" && node.tagName === "a") {
    const href = node.properties?.href;
    if (typeof href === "string") {
      // A Windows drive ("F:/x") reads as the protocol "f:" to sanitize's URL parser
      // and is stripped; "./" makes it protocol-less. POSIX absolute paths are safe
      // as-is. UNC (//server/share) has no safe form here and keeps its old behavior.
      const path = localPathFromHref(href);
      if (/^[a-zA-Z]:[\\/]/.test(path)) {
        node.properties = { ...(node.properties ?? {}), href: `./${path.replace(/\\/g, "/")}` };
      } else if (path.startsWith("/") && !path.startsWith("//")) {
        node.properties = { ...(node.properties ?? {}), href: path };
      }
    }
  }
  for (const child of node.children ?? []) normalizeLocalHrefs(child);
}

function retagLocalLinks(node: HastNode): void {
  if (node.type === "element" && node.tagName === "a") {
    const href = node.properties?.href;
    // A scheme-less path passes sanitize untouched, so classify from the href itself.
    if (typeof href === "string" && isLocalFileHref(href)) node.tagName = "locallink";
  }
  for (const child of node.children ?? []) retagLocalLinks(child);
}

// "./F:/x" is the sanitize-safe transport form of a Windows drive added above;
// everything else is either a plain path or file:///F:/x, file:///home/x, file://server/share.
function localPathFromHref(href: string): string {
  if (/^\.\/[a-zA-Z]:[\\/]/.test(href)) return href.slice(2);
  if (!/^file:/i.test(href)) return href;
  try {
    const url = new URL(href);
    const path = decodeURIComponent(url.pathname);
    return url.host ? `//${url.host}${path}` : path.replace(/^\/([a-zA-Z]:)/, "$1");
  } catch {
    return href.replace(/^file:\/*/i, "");
  }
}

// A filesystem path cannot be navigated to by the webview, so hand it to the system
// default app as a file:// URL. Relative paths resolve against the session cwd (same
// rule the image chips use); Tauri's opener permission already allows file://*.
function openLocalPath(path: string) {
  const st = useAppStore.getState();
  const cwd = st.activePath ? st.openSessions.get(st.activePath)?.cwd : undefined;
  const absolute = path.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(path) || !cwd ? path : `${cwd}/${path}`;
  const normalized = absolute.replace(/\\/g, "/");
  const url = normalized.startsWith("//") ? `file:${normalized}` : `file:///${normalized.replace(/^\/+/, "")}`;
  void openExternal(encodeURI(url));
}

// Pass order is the array order: the retags have to run after sanitize (the nodes still
// exist) and before harden (which would block them). Reference-stable, like mdComponents.
const MD_REHYPE_PLUGINS = [
  defaultRehypePlugins.raw,
  () => (tree: HastNode) => normalizeLocalHrefs(tree),
  defaultRehypePlugins.sanitize,
  () => (tree: HastNode) => retagLocalImages(tree),
  () => (tree: HastNode) => retagLocalLinks(tree),
  defaultRehypePlugins.harden,
];

// mdComponents must stay a module-level, reference-stable constant — streamdown memoizes per
// block and compares the components reference; an inline literal would punch through the cache.
function mdTag<K extends keyof JSX.IntrinsicElements>(tag: K, className: string) {
  return ({ node, ...rest }: ElProps<K>) => createElement(tag, { ...rest, className });
}

// ```svg → sandboxed image. An <img> loading an SVG document cannot execute its
// scripts or fetch external resources (browser guarantee), so model output needs no sanitizer.
function SvgDiagram({ source }: { source: string }) {
  const url = useMemo(() => URL.createObjectURL(new Blob([source], { type: "image/svg+xml" })), [source]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return <img className="md-diagram" src={url} alt="SVG diagram" />;
}

// mermaid's render() wants a unique id per call.
let mermaidSeq = 0;

function renderMermaid(source: string): Promise<string> {
  // mermaid (450KB+ with deps) loads on the first ```mermaid block, mirroring
  // the viz-js lazy pattern below.
  return mermaidForScheme()
    .then((plugin) => plugin.getMermaid().render(`mmd-${++mermaidSeq}`, source))
    .then((r) => r.svg);
}

// graphviz via viz-js (WASM); renderSVGElement throws on bad dot source
let vizPromise: Promise<Viz> | undefined;
function renderDot(source: string): Promise<string> {
  vizPromise ??= import("@viz-js/viz").then((m) => m.instance());
  return vizPromise.then((viz) => viz.renderSVGElement(source).outerHTML);
}

// Diagram → sandboxed <img> (same script-proof blob as ```svg). Until the render lands, or when
// the engine rejects the source, the plain code block shows instead.
function AsyncDiagram({ source, render, alt, language }: { source: string; render: (src: string) => Promise<string>; alt: string; language: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    setSvg(null);
    setFailed(false);
    render(source)
      .then((out) => {
        if (alive) setSvg(out);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [source, render]);
  const url = useMemo(
    () => (svg ? URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })) : null),
    [svg],
  );
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  if (failed) {
    return (
      <div className="md-code-block-frame">
        <CodeBlock className="md-streamdown-code" code={source} language={language} lineNumbers={false}>
          <MdCopyButton code={source} />
        </CodeBlock>
      </div>
    );
  }
  if (!url) return null; // render not finished yet
  return <img className="md-diagram" src={url} alt={alt} />;
}

// streamdown's CodeBlockCopyButton gives up when navigator.clipboard is absent, and a remote LAN
// client reaches the host over plain http (insecure context, no clipboard API): route through
// copyText, whose execCommand fallback still copies there.
function MdCopyButton({ code }: { code: string }) {
  const { copied, copy } = useCopyFeedback();
  return (
    <button
      type="button"
      data-streamdown="code-block-copy-button"
      aria-label={t("chat.copyCode")}
      title={t("chat.copyCode")}
      onClick={() => void copy(code)}
    >
      <Icon name={copied ? "check" : "copy"} size={14} />
    </button>
  );
}

function mdCodeBlock({ className, children }: ElProps<"code">) {
  const [wrapLongLines, setWrapLongLines] = useState(false);
  const isIncomplete = useIsCodeFenceIncomplete();
  const language = className?.match(/(?:^|\s)language-([^\s]+)/)?.[1]?.toLowerCase() || "text";
  const nestedCode = isValidElement<{ children?: unknown }>(children) && typeof children.props.children === "string"
    ? children.props.children
    : null;
  const source = (typeof children === "string" ? children : nestedCode || "").replace(/\n+$/, "");
  const extension = CODE_LANGUAGE_EXTENSIONS[language] || language;

  // Diagram blocks gated by the base's switches (undefined = on, the base default):
  // tui.renderSvg drives ```svg, tui.autoGraph drives ```mermaid and graphviz ```dot.
  // All stay plain code while the fence is streaming or when rendering is off/failed.
  const renderSvg = useAppStore((s) => s.hostSettings?.values?.["tui.renderSvg"] !== false);
  const autoGraph = useAppStore((s) => s.hostSettings?.values?.["tui.autoGraph"] !== false);
  const complete = !isIncomplete && source.trim().length > 0;
  if (language === "svg" && renderSvg && complete) return <SvgDiagram source={source} />;
  if (autoGraph && complete) {
    if (language === "mermaid") return <AsyncDiagram source={source} render={renderMermaid} alt="Mermaid diagram" language="mermaid" />;
    if (language === "dot" || language === "graphviz") return <AsyncDiagram source={source} render={renderDot} alt="Graphviz diagram" language="dot" />;
  }

  return (
    <div className="md-code-block-frame">
      <span className="md-code-language-icon" aria-hidden="true">
        <Icon name={fileTypeIcon(`snippet.${extension}`)} size={14} />
      </span>
      <CodeBlock
        className="md-streamdown-code"
        code={source}
        data-wrap={wrapLongLines ? "on" : "off"}
        isIncomplete={isIncomplete}
        language={language}
        lineNumbers={false}
      >
        <button
          type="button"
          data-streamdown="code-block-wrap-button"
          aria-label={wrapLongLines ? t("chat.disableWordWrap") : t("chat.enableWordWrap")}
          aria-pressed={wrapLongLines}
          title={wrapLongLines ? t("chat.disableWordWrap") : t("chat.enableWordWrap")}
          onClick={() => setWrapLongLines((wrapped) => !wrapped)}
        >
          <Icon name="wrapText" size={14} />
        </button>
        <MdCopyButton code={source} />
      </CodeBlock>
    </div>
  );
}

export const mdComponents: Components = {
  p: mdTag("p", "md-p"),
  h1: mdTag("h1", "md-h md-h1"),
  h2: mdTag("h2", "md-h md-h2"),
  h3: mdTag("h3", "md-h md-h3"),
  h4: mdTag("h4", "md-h md-h4"),
  h5: mdTag("h5", "md-h md-h5"),
  h6: mdTag("h6", "md-h md-h6"),
  ul: mdTag("ul", "md-ul"),
  ol: mdTag("ol", "md-ol"),
  blockquote: mdTag("blockquote", "md-quote"),
  hr: mdTag("hr", "md-hr"),
  table: mdTag("table", "md-table"),
  // Links: left click opens the right-panel built-in browser, ⌘/Ctrl+click the system one —
  // Tauri's WebView silently ignores target=_blank new-window requests, so a bare <a> never
  // opens. Non-http(s) hrefs keep default behavior: the manual view is an iframe and cannot
  // load file:// targets. An extension-claimed scheme is a click, not navigation: the host
  // hands it to the owning extension and unknown schemes are ignored there.
  a: ({ node, href, ...rest }: ElProps<"a">) =>
    createElement("a", {
      ...rest,
      className: "md-link",
      onClick: (e: ReactMouseEvent<HTMLAnchorElement>) => {
        if (href && /^https?:\/\//i.test(href)) {
          e.preventDefault();
          e.stopPropagation();
          if (modDown(e)) void openExternal(href);
          else openInBrowser(href);
          return;
        }
        const scheme = href?.match(/^([a-z][a-z0-9+.-]+):/i)?.[1]?.toLowerCase();
        if (!scheme || ["mailto", "file", "data", "blob"].includes(scheme)) return;
        e.preventDefault();
        e.stopPropagation();
        const st = useAppStore.getState();
        const sessionId = st.activePath ? st.openSessions.get(st.activePath)?.sessionId : undefined;
        if (sessionId) sendToHost({ type: "link_activate", sessionId, url: href });
      },
    }),
  // Images: remote/data URLs render inline (the Tauri webview has no CSP restrictions); a local
  // filesystem path cannot load there, so it renders as a clickable file chip that opens the
  // right-panel image preview (read_image) instead of a broken <img>.
  img: ({ node, src, alt, ...rest }: ElProps<"img">) => {
    if (
      typeof src === "string" &&
      !/^(https?:|data:|blob:)/i.test(src) &&
      IMAGE_EXTS[src.split(".").pop()?.toLowerCase() ?? ""]
    ) {
      return <FileChip path={src} onNameClick={() => openImagePathPanel(src)} />;
    }
    return <img {...rest} src={src} alt={alt} className="md-img" />;
  },
  // Bare project-relative image sources, retagged by the local-image rehype pass before harden
  // would block them: same file chip as the absolute-path branch.
  localimg: ({ node, src }: ElProps<"img">) =>
    typeof src === "string" ? <FileChip path={src} onNameClick={() => openImagePathPanel(src)} /> : null,
  // Local file links (anything retagged by retagLocalLinks): keep the authored link text,
  // but open the path in its default app instead of navigating the webview.
  locallink: ({ node, href, ...rest }: ElProps<"a">) => {
    const path = typeof href === "string" ? localPathFromHref(href) : undefined;
    return createElement("a", {
      ...rest,
      className: "md-link",
      title: path,
      onClick: (e: ReactMouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (path) openLocalPath(path);
      },
    });
  },
  // Task-list checkboxes: type/disabled hardcoded explicitly rather than relying on upstream
  // attribute pass-through, so a task list never renders an interactive input.
  input: ({ node, ...rest }: ElProps<"input">) =>
    createElement("input", { ...rest, type: "checkbox", disabled: true, className: "md-task-cb" }),
  code: mdCodeBlock,
  inlineCode: mdTag("code", "md-inline-code"),
};

// streamdown config constants (kept reference-stable to avoid resetting its internal context on
// streaming frames): controls keep only the code-block copy button.
export const mdControls = { code: { copy: true, download: false }, table: false, image: false };
export const MD_LINK_SAFETY_OFF = { enabled: false };

// Mermaid plugin per color scheme; a rendered diagram is a render-time snapshot, so a later
// theme switch re-colors only newly rendered diagrams (shiki re-themes via CSS variables,
// mermaid inlines colors — the known limitation).
const mermaidPlugins: { light?: DiagramPlugin; dark?: DiagramPlugin } = {};
let mermaidModule: Promise<typeof mermaidNs> | undefined;
function mermaidForScheme(): Promise<DiagramPlugin> {
  const theme = document.documentElement.dataset.theme || "dark";
  const light = getThemeById(theme)?.shikiTheme === "light-plus";
  const slot = light ? "light" : "dark";
  mermaidModule ??= import("@streamdown/mermaid");
  return mermaidModule.then((m) => {
    mermaidPlugins[slot] ??= m.createMermaidPlugin({
      config: { startOnLoad: false, securityLevel: "strict", theme: light ? "default" : "dark" },
    });
    return mermaidPlugins[slot]!;
  });
}

type MdSurfaceProps = { text: string } & Omit<JSX.IntrinsicElements["div"], "children">;

const MATH_PLUGIN = {
  name: "katex" as const,
  type: "math" as const,
  remarkPlugin: remarkMath,
  rehypePlugin: createMathPlugin({ errorColor: "var(--err)" }).rehypePlugin,
};

// Reference-stable plugin bundles per code-plugin key: streamdown compares the plugins object
// by reference on streaming frames, so an inline literal (or a fresh useMemo object) would reset
// its internal context every render.
const SURFACE_PLUGINS: Record<
  CodePluginKey,
  { code: (typeof CODE_PLUGINS)[CodePluginKey]; cjk: typeof cjk; math: typeof MATH_PLUGIN }
> = {
  default: { code: CODE_PLUGINS.default, cjk, math: MATH_PLUGIN },
  nord: { code: CODE_PLUGINS.nord, cjk, math: MATH_PLUGIN },
};

// The wrapper div carries the surface's classes (md-body + md-surface and any domain class) and
// passes remaining props (style/data-*) through. The codePlugin follows the theme registry's
// shikiTheme (dark-plus, or nord for nord-family themes) to match the theme's color intensity.
export default function MdSurface({ text, ...rest }: MdSurfaceProps) {
  const pluginKey = useActiveCodePlugin();
  const safeText = useMemo(() => fixStrongAutolink(normalizeMathDelimiters(text)), [text]);

  return (
    <div {...rest}>
      <Streamdown
        key={pluginKey}
        plugins={SURFACE_PLUGINS[pluginKey]}
        components={mdComponents}
        rehypePlugins={MD_REHYPE_PLUGINS}
        lineNumbers={false}
        codeBlockMaxHeight={400}
        tableMaxHeight={0}
        controls={mdControls}
        linkSafety={MD_LINK_SAFETY_OFF}
      >
        {safeText}
      </Streamdown>
    </div>
  );
}
