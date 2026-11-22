#!/usr/bin/env bun
// Model-role sync gate: keeps the settings roles page aligned with the base's
// built-in chat role list. `ROLE_DESC_KEYS` is hand-written copy, so a base
// upgrade that adds a chat role would silently fall back to the "custom role"
// blurb — this gate fails until the role gets a description in both packs.
// It also rejects table entries for roles the base no longer ships.
//
// Usage: bun scripts/check-model-roles.ts
import { CHAT_MODEL_ROLE_IDS } from "@oh-my-pi/pi-coding-agent/config/model-roles";
import { ROLE_DESC_KEYS } from "../ui-src/components/settings/role-desc.ts";
import { settingsPageZh } from "../ui-src/i18n/locales/ui/settingsPage.zh.ts";
import { settingsPageEn } from "../ui-src/i18n/locales/ui/settingsPage.en.ts";

const problems: string[] = [];
const baseRoles: string[] = [...CHAT_MODEL_ROLE_IDS];

// 1. Description table ⇄ base chat role list, both directions.
for (const id of baseRoles) {
  if (!(id in ROLE_DESC_KEYS)) {
    problems.push(`描述映射缺内置角色 ${id}：在 ui-src/components/settings/role-desc.ts 补一行，并给中英语言包各加 settingsPage.model.roleDesc.${id}`);
  }
}
for (const id of Object.keys(ROLE_DESC_KEYS)) {
  if (!baseRoles.includes(id)) {
    problems.push(`描述映射含底座已无的 chat 角色 ${id}：从 ui-src/components/settings/role-desc.ts 删除，并清理语言包`);
  }
}

// 2. Every mapped key resolves in both packs (the i18n key gate cannot see this:
//    the keys are read indirectly through a table).
const packs: Array<[string, Record<string, string>]> = [
  ["zh-CN", settingsPageZh.model.roleDesc],
  ["en", settingsPageEn.model.roleDesc],
];
const mappedLeaves = new Set<string>();
for (const [locale, desc] of packs) {
  for (const key of Object.values(ROLE_DESC_KEYS)) {
    const leaf = key.slice(key.lastIndexOf(".") + 1);
    mappedLeaves.add(leaf);
    if (typeof desc[leaf] !== "string" || desc[leaf] === "") {
      problems.push(`${locale} 语言包缺 settingsPage.model.roleDesc.${leaf}`);
    }
  }
  for (const leaf of Object.keys(desc)) {
    if (!mappedLeaves.has(leaf)) {
      problems.push(`${locale} 语言包的 roleDesc.${leaf} 没有对应角色映射`);
    }
  }
}

if (problems.length > 0) {
  console.error("✗ 模型角色与底座不同步：");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}
console.log(`✓ 模型角色同步：${baseRoles.length} 个内置 chat 角色，描述映射与中英语言包一致`);