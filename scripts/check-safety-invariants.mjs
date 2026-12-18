#!/usr/bin/env node
// Safety and isolation invariants gate:
// 1. Release build must not enable Tauri devtools feature or inherit WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS (RULE-015).
// 2. Quota lookup entry (host/limits/index.ts) must not read third-party local state or homedir (RULE-011).
// 3. Scripts must not hardcode the default profile or ~/.omp/agent path outside smoke-profile.ts.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const errors = [];

// 1. Tauri release anti-takeover (RULE-015)
const cargoToml = readFileSync(join(root, "src-tauri/Cargo.toml"), "utf8");
for (const line of cargoToml.split("\n")) {
  if (/^\s*tauri\s*=/.test(line) && /["']devtools["']/.test(line)) {
    errors.push("src-tauri/Cargo.toml: tauri dependency must not enable 'devtools' feature (RULE-015)");
  }
}

const libRs = readFileSync(join(root, "src-tauri/src/lib.rs"), "utf8");
if (
  !/#\[cfg\([^\n]*not\(debug_assertions\)[^\n]*\)\][\s\S]{0,400}remove_var\(["']WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS["']\)/.test(
    libRs,
  )
) {
  errors.push(
    "src-tauri/src/lib.rs: non-debug build must clear WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS before webview init (RULE-015)",
  );
}

// 2. Quota entry isolation (RULE-011)
const limitsIndex = readFileSync(join(root, "host/limits/index.ts"), "utf8");
const forbiddenInLimits = [
  /os\.homedir\b/,
  /\bhomedir\s*\(/,
  /\.claude|\.codex|\.cline|\.zcode|\.grok|\.factory/,
  /state\.vscdb/,
  /Application Support/,
];
for (const pat of forbiddenInLimits) {
  if (pat.test(limitsIndex)) {
    errors.push(`host/limits/index.ts: forbidden third-party local state reference (${pat.source}) (RULE-011)`);
  }
}

// 3. Profile isolation in scripts/
const scriptsDir = join(root, "scripts");
for (const entry of readdirSync(scriptsDir, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  if (!/\.(ts|tsx|mjs)$/.test(entry.name)) continue;
  if (entry.name === "smoke-profile.ts" || entry.name.startsWith("check-")) continue;

  const fullPath = join(scriptsDir, entry.name);
  const relPath = relative(root, fullPath);
  const lines = readFileSync(fullPath, "utf8").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*\/\//.test(line)) continue;
    if (/OMP_PROFILE\s*=\s*["']?default\b/.test(line)) {
      errors.push(`${relPath}:${i + 1}: must not reference OMP_PROFILE=default`);
    }
    if (/["']~\/\.omp\/agent/.test(line)) {
      errors.push(`${relPath}:${i + 1}: must not hardcode ~/.omp/agent; use smoke-profile.ts`);
    }
  }
}

if (errors.length > 0) {
  console.error("Safety invariants gate failed:");
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log("Safety invariants gate passed (Tauri release, quota isolation, profile isolation)");
