#!/usr/bin/env node
// Tool translation symmetry gate (executable replacement for RULE-001):
// Verifies that tool names explicitly branched in ui-src/components/chat/ToolRow.tsx
// have matching handling in host/translate-tool.ts (unless handled generically).
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const toolRow = readFileSync(join(root, "ui-src/components/chat/ToolRow.tsx"), "utf8");
const translateTool = readFileSync(join(root, "host/translate-tool.ts"), "utf8");

// Tools handled by generic path/files/content forwarding or UI-only grouping
const GENERIC_OR_GROUP_TOOLS = new Set([
  "read",
  "edit",
  "write",
  "apply_patch",
  "thinking",
  "cmd",
  "device",
]);

const uiTools = new Set();
const namePattern = /(?:item\.name|name)\s*===\s*"([a-zA-Z0-9_]+)"/g;
let match;
while ((match = namePattern.exec(toolRow)) !== null) {
  uiTools.add(match[1]);
}

const missing = [];
for (const tool of [...uiTools].sort()) {
  if (GENERIC_OR_GROUP_TOOLS.has(tool)) continue;
  const escaped = tool.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hasTranslate = new RegExp(`["']${escaped}["']`).test(translateTool);
  if (!hasTranslate) {
    missing.push(tool);
  }
}

if (missing.length > 0) {
  console.error(
    `Tool translation gate failed: ToolRow.tsx handles [${missing.join(", ")}] without explicit entries in host/translate-tool.ts`,
  );
  process.exit(1);
}

console.log(`Tool translation gate passed (${uiTools.size} UI tool branches verified)`);
