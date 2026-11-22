// Sidebar row label: a just-created session has no disk row yet and the host's pool-fallback
// row carries firstMessage:"" (the create_session list frame is built before the prompt RPC
// lands), so the row must fall back to this channel's optimistic first prompt instead of
// rendering the "(empty session)" placeholder until the first assistant entry persists.
// Run: OMP_PROFILE=omp-desktop-test bun test scripts/sidebar-session-label.test.ts --pool=forks --poolOptions.forks.singleFork
import "./dom-stub";
import { describe, expect, test } from "bun:test";

const { initI18n, t } = await import("../ui-src/i18n");
initI18n("zh-CN");
const { sessionLabel } = await import("../ui-src/components/main/sidebar/util");

describe("sidebar session label", () => {
  test("the optimistic first prompt labels an unpersisted row", () => {
    expect(sessionLabel({ title: null, firstMessage: "" }, "写一个回归测试")).toBe("写一个回归测试");
  });

  test("the disk first message outranks the local prompt", () => {
    expect(sessionLabel({ title: null, firstMessage: "persisted prompt" }, "local prompt")).toBe("persisted prompt");
  });

  test("the base's no-messages sentinel does not outrank the local prompt", () => {
    expect(sessionLabel({ title: null, firstMessage: "(no messages)" }, "local prompt")).toBe("local prompt");
  });

  test("a title still wins over both", () => {
    expect(sessionLabel({ title: "生成后的标题", firstMessage: "" }, "local prompt")).toBe("生成后的标题");
  });

  test("attachment framing is stripped from the local prompt too", () => {
    const framed = '<attached-session path="a.jsonl">\n<user>\nold turn\n</user>\n</attached-session>\n新问题';
    expect(sessionLabel({ title: null, firstMessage: "" }, framed)).toBe("新问题");
  });

  test("no title, no first message, no local prompt keeps the empty placeholder", () => {
    expect(sessionLabel({ title: null, firstMessage: "" }, "")).toBe(t("sidebar.emptySession"));
  });
});