#!/usr/bin/env node
// UI invariants gate (executable replacement for RULE-005 & RULE-006 root ErrorBoundary):
// 1. React hooks ordering (RULE-005): no useXxx() hook calls after a top-level conditional early return inside a component/hook.
// 2. Root render must be wrapped in ErrorBoundary (RULE-006).
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();

function collectTsFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectTsFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

// Strip comments and string literals while preserving newlines so line numbers stay exact.
function stripCommentsAndStrings(src) {
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];
    if (ch === "/" && next === "/") {
      while (i < n && src[i] !== "\n") {
        out += " ";
        i++;
      }
      continue;
    }
    if (ch === "/" && next === "*") {
      out += "  ";
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        out += src[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < n) {
        out += "  ";
        i += 2;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      out += quote;
      i++;
      while (i < n && src[i] !== quote) {
        if (src[i] === "\\") {
          out += src[i + 1] === "\n" ? "\n " : "  ";
          i += 2;
          continue;
        }
        out += src[i] === "\n" ? "\n" : " ";
        i++;
      }
      if (i < n) {
        out += quote;
        i++;
      }
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function checkHooksOrder(code, relPath, hookErrors) {
  const clean = stripCommentsAndStrings(code);
  const lines = clean.split("\n");
  // Match top-level component or custom hook declarations
  const fnPattern = /^(?:export\s+(?:default\s+)?)?(?:function\s+([A-Z][A-Za-z0-9_]*|use[A-Z][A-Za-z0-9_]*)\s*\(|const\s+([A-Z][A-Za-z0-9_]*|use[A-Z][A-Za-z0-9_]*)\s*=\s*(?:\([^)]*\)|[A-Za-z0-9_]+)\s*=>\s*\{)/;

  let inFn = null;
  let braceDepth = 0;
  let seenEarlyReturnLine = null;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (!inFn) {
      const m = fnPattern.exec(line);
      if (m) {
        inFn = m[1] || m[2];
        braceDepth = 0;
        seenEarlyReturnLine = null;
      }
    }
    if (inFn) {
      // Check hooks and early returns only at depth === 1 (top-level body of component/hook)
      if (braceDepth === 1) {
        if (seenEarlyReturnLine !== null) {
          const hookMatch = /\b(use[A-Z][A-Za-z0-9_]*)\s*\(/.exec(line);
          if (hookMatch) {
            hookErrors.push(
              `${relPath}:${idx + 1}: hook '${hookMatch[1]}' called in ${inFn} after conditional early return at line ${seenEarlyReturnLine}`,
            );
          }
        }
        if (seenEarlyReturnLine === null && /^\s*if\s*\([^)]*\)\s*(?:\{[^}]*)?\breturn\b/.test(line)) {
          seenEarlyReturnLine = idx + 1;
        }
      }
      for (const ch of line) {
        if (ch === "{") braceDepth++;
        else if (ch === "}") {
          braceDepth--;
          if (braceDepth <= 0) {
            inFn = null;
            seenEarlyReturnLine = null;
            break;
          }
        }
      }
    }
  }
}

const files = collectTsFiles(join(root, "ui-src"));
const errors = [];

for (const fullPath of files) {
  const relPath = relative(root, fullPath);
  const code = readFileSync(fullPath, "utf8");
  checkHooksOrder(code, relPath, errors);
}

// 2. Root ErrorBoundary check (RULE-006)
const mainTsx = readFileSync(join(root, "ui-src/main.tsx"), "utf8");
const appTsx = readFileSync(join(root, "ui-src/App.tsx"), "utf8");
if (!/ErrorBoundary/.test(mainTsx) && !/ErrorBoundary/.test(appTsx)) {
  errors.push("ui-src/main.tsx / App.tsx: root render tree must be wrapped in ErrorBoundary (RULE-006)");
}

if (errors.length > 0) {
  console.error("UI invariants gate failed:");
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(`UI invariants gate passed (${files.length} files checked for hooks order & ErrorBoundary)`);
