import { mathOpenerAt, mathSpanAt } from "@oh-my-pi/pi-utils/math-delimiters";
import type { Root } from "mdast";

// Keep recognition on the base grammar, then carry formulas through Streamdown as opaque tokens.
// This prevents remark-math from applying its different currency, escape and delimiter rules.
const TOKEN_START = "\uE000";
const TOKEN_END = "\uE001";
const TOKEN_RE = /\uE000([ID])([0-9a-f]*)\uE001/g;
const FENCE_LINE_RE = /^ {0,3}(`{3,}|~{3,})/;
const INLINE_CODE_RE = /(`+)(?:[\s\S]*?[^`])?\1(?!`)/g;
const HTML_CODE_RE = /<code\b[^>]*>[\s\S]*?<\/code\s*>/gi;
const HTML_BLOCK_RE =
  /^ {0,3}<(?:\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:\s|\/?>|$)|pre|script|style|textarea|!--|\?|!\[CDATA\[|![A-Z])/i;
const BARE_ENV_BEGIN_RE = /^\\begin\{([A-Za-z]+\*?)\}/;
const BARE_MATH_ENVIRONMENTS: Record<string, true> = {
  matrix: true,
  smallmatrix: true,
  pmatrix: true,
  bmatrix: true,
  Bmatrix: true,
  vmatrix: true,
  Vmatrix: true,
  cases: true,
  dcases: true,
  rcases: true,
  drcases: true,
  aligned: true,
  alignedat: true,
  align: true,
  alignat: true,
  split: true,
  gathered: true,
  gatheredat: true,
  gather: true,
  multline: true,
  equation: true,
  eqnarray: true,
  array: true,
  subarray: true,
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeMath(body: string, display: boolean): string {
  const hex = Array.from(encoder.encode(body), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${TOKEN_START}${display ? "D" : "I"}${hex}${TOKEN_END}`;
}

function decodeMath(hex: string): string {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return decoder.decode(bytes);
}

function maskedMarkdown(source: string): Uint8Array {
  const masked = new Uint8Array(source.length);
  const mark = (from: number, to: number) => masked.fill(1, from, to);
  const lines = /.*(?:\r?\n|$)/g;
  let fence = "";
  let htmlBlock = false;
  for (let match = lines.exec(source); match?.[0]; match = lines.exec(source)) {
    const start = match.index;
    const line = match[0].replace(/\r?\n$/, "");
    const fenceMatch = line.match(FENCE_LINE_RE);
    if (fence) {
      mark(start, start + match[0].length);
      if (fenceMatch && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length) fence = "";
      continue;
    }
    if (fenceMatch) {
      fence = fenceMatch[1];
      mark(start, start + match[0].length);
      continue;
    }
    if (htmlBlock || HTML_BLOCK_RE.test(line) || /^(?: {4}|\t)/.test(line)) {
      mark(start, start + match[0].length);
      htmlBlock = line.trim() !== "";
      continue;
    }
  }

  const chars = source.split("");
  for (let i = 0; i < source.length; i++) {
    if (masked[i] && source[i] !== "\n" && source[i] !== "\r") chars[i] = " ";
  }
  const scan = chars.join("");
  for (const re of [INLINE_CODE_RE, HTML_CODE_RE]) {
    re.lastIndex = 0;
    for (let match = re.exec(scan); match; match = re.exec(scan)) mark(match.index, match.index + match[0].length);
  }
  return masked;
}

function cleanContainerPrefixes(body: string): string {
  return body.replace(/\n {0,3}(?:> ?)+/g, "\n");
}

function bareMathAt(source: string, at: number): { start: number; end: number; body: string } | undefined {
  const lineStart = source.lastIndexOf("\n", at - 1) + 1;
  if (!/^(?: {0,3}(?:> ?)*| +)$/.test(source.slice(lineStart, at))) return undefined;
  const begin = BARE_ENV_BEGIN_RE.exec(source.slice(at));
  if (!begin || !BARE_MATH_ENVIRONMENTS[begin[1].endsWith("*") ? begin[1].slice(0, -1) : begin[1]]) return undefined;
  const previousEnd = lineStart > 0 ? lineStart - 1 : -1;
  const previousStart = previousEnd >= 0 ? source.lastIndexOf("\n", previousEnd - 1) + 1 : -1;
  const atBlockBoundary = lineStart === 0 || source.slice(0, lineStart).endsWith("\n\n") || source.slice(0, lineStart).endsWith("\r\n\r\n");
  const withLhs = previousStart >= 0 && /[=([{]\s*$/.test(source.slice(previousStart, previousEnd + 1));
  if (!atBlockBoundary && !withLhs) return undefined;
  const endToken = `\\end{${begin[1]}}`;
  const endAt = source.indexOf(endToken, at + begin[0].length);
  if (endAt === -1 || /\n[ \t]*\n/.test(source.slice(at, endAt))) return undefined;
  const end = endAt + endToken.length;
  const start = withLhs ? previousStart : at;
  return { start, end, body: cleanContainerPrefixes(source.slice(start, end)) };
}

export function normalizeMathDelimiters(source: string): string {
  const masked = maskedMarkdown(source);
  let output = "";
  let cursor = 0;
  let at = 0;
  let line = 1;
  let rejectedLine = -1;
  while (at < source.length) {
    if (source[at] === "\n") {
      line++;
      rejectedLine = -1;
      at++;
      continue;
    }
    if (masked[at]) {
      at++;
      continue;
    }
    const bare = source[at] === "\\" ? bareMathAt(source, at) : undefined;
    if (bare && !masked.subarray(bare.start, bare.end).includes(1)) {
      output += source.slice(cursor, bare.start) + encodeMath(bare.body, true);
      at = bare.end;
      cursor = at;
      continue;
    }
    const opener = mathOpenerAt(source, at);
    if (!opener) {
      at++;
      continue;
    }
    const span = rejectedLine === line ? undefined : mathSpanAt(source, at);
    if (span && !span.body.includes("`") && !masked.subarray(at, span.end).includes(1)) {
      output += source.slice(cursor, at) + encodeMath(cleanContainerPrefixes(span.body), span.display);
      at = span.end;
      cursor = at;
      continue;
    }
    let backslashes = 0;
    for (let i = at - 1; i >= 0 && source[i] === "\\"; i--) backslashes++;
    if (backslashes % 2 === 0) rejectedLine = line;
    at += opener.length;
  }
  return output + source.slice(cursor);
}

type MathMdNode = {
  type: string;
  value?: string;
  display?: boolean;
  children?: MathMdNode[];
  data?: Record<string, unknown>;
};

function inlineMath(body: string, display: boolean): MathMdNode {
  return {
    type: "inlineMath",
    value: body,
    display,
    data: {
      hName: "code",
      hProperties: { className: ["language-math", "math-inline"] },
      hChildren: [{ type: "text", value: body }],
    },
  };
}

function displayMath(body: string): MathMdNode {
  return {
    type: "math",
    value: body,
    data: {
      hName: "pre",
      hChildren: [
        {
          type: "element",
          tagName: "code",
          properties: { className: ["language-math", "math-display"] },
          children: [{ type: "text", value: body }],
        },
      ],
    },
  };
}

function transformChildren(parent: MathMdNode): void {
  if (!parent.children) return;
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (child.type === "text" && child.value?.includes(TOKEN_START)) {
      const replacement: MathMdNode[] = [];
      let last = 0;
      for (const match of child.value.matchAll(TOKEN_RE)) {
        const at = match.index;
        if (at > last) replacement.push({ type: "text", value: child.value.slice(last, at) });
        replacement.push(inlineMath(decodeMath(match[2]), match[1] === "D"));
        last = at + match[0].length;
      }
      if (last < child.value.length) replacement.push({ type: "text", value: child.value.slice(last) });
      parent.children.splice(i, 1, ...replacement);
      i += replacement.length - 1;
    } else {
      transformChildren(child);
    }
  }
}

export function remarkMath() {
  return (tree: Root) => {
    const visit = (parent: MathMdNode) => {
      if (!parent.children) return;
      transformChildren(parent);
      for (let i = 0; i < parent.children.length; i++) {
        const child = parent.children[i];
        if (child.type === "paragraph" && child.children?.length === 1 && child.children[0].type === "inlineMath" && child.children[0].display) {
          parent.children[i] = displayMath(child.children[0].value!);
        } else {
          visit(child);
        }
      }
    };
    visit(tree as MathMdNode);
  };
}
