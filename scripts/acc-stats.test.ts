// ACC compaction stats rows (host/acc-stats.ts): the per-compression figures the
// usage dashboard's ACC section renders. Pins the two derivations that are easy
// to get wrong — the round's extra cost (the status/compress calls plus the
// request each one triggers, deduped when one message carries both) and the
// saving multiplier (requests after the fold) at the model's cache-read rate.
// Run: OMP_PROFILE=omp-desktop-test bun test --pool=forks --poolOptions.forks.singleFork scripts/acc-stats.test.ts
import { describe, expect, test } from "bun:test";
import type { Usage } from "@oh-my-pi/pi-catalog/types";
import { parseAccStatsJournal } from "../host/acc-stats.ts";
import { AccRuntimeState } from "../host/acc-runtime.ts";
import type { AccSummaryData } from "../host/acc-persist.ts";
import type { AgentMessage } from "@oh-my-pi/pi-agent-core";
import type { SessionEntry } from "@oh-my-pi/pi-coding-agent";
import { priceUsage, type UsagePricer } from "../host/catalog-cost.ts";
import { ACC_DEFAULT_PARAMS, estimateBreakevenTurns } from "../host/acc-plan.ts";
import { renderEphemeralMessage, renderStatusText } from "../host/acc-status-tool.ts";

type Line = Record<string, unknown>;

function assistant(id: string, toolNames: string[], usage: Partial<Record<string, number>>, model = "test/model"): Line {
  return {
    type: "message",
    id,
    message: {
      role: "assistant",
      model,
      content: [
        { type: "text", text: "ok" },
        ...toolNames.map((name, i) => ({ type: "toolCall", id: `${id}-call-${i}`, name, arguments: {} })),
      ],
      usage: {
        input: usage.input ?? 100,
        output: usage.output ?? 10,
        cacheRead: usage.cacheRead ?? 0,
        cacheWrite: 0,
        totalTokens: usage.totalTokens ?? 110,
        cost: {
          input: usage.costInput ?? 0,
          output: usage.costOutput ?? 0,
          cacheRead: usage.costCacheRead ?? 0,
          cacheWrite: 0,
          total: usage.costTotal ?? 0,
        },
      },
    },
  };
}

function toolResult(id: string, toolName: string): Line {
  return {
    type: "message",
    id,
    message: { role: "toolResult", toolCallId: `${id}-call`, toolName, content: [{ type: "text", text: "done" }] },
  };
}

function summary(id: string, meta: Record<string, unknown>): Line {
  return {
    type: "custom",
    id,
    customType: "accSummary",
    data: {
      summary: "folded work",
      index: [{ id: "block-1", tokens: 1000, intent: "block one" }],
      meta: { createdAt: 1_760_000_000_000, depth: 0, method: "normal", keepIds: [], supersedes: [], ...meta },
    },
  };
}

const journal = (...lines: Line[]): string =>
  [
    { type: "session", id: "s1", version: 3, timestamp: "2026-10-22T00:00:00.000Z", cwd: "/repo/demo" },
    ...lines,
  ]
    .map((l) => JSON.stringify(l))
    .join("\n");

describe("parseAccStatsJournal", () => {
  const status = assistant("m1", ["context_status"], { totalTokens: 1000, costTotal: 0.01 });
  const compress = assistant("m2", ["compress_context"], {
    totalTokens: 2000,
    costTotal: 0.02,
    // cache-read rate of this call: 0.002 cost / 1000 tokens = 2e-6 per token
    cacheRead: 1000,
    costCacheRead: 0.002,
  });
  const afterCompress = assistant("m4", ["read"], { totalTokens: 3000, costTotal: 0.03 });

  test("extra cost covers the status/compress calls and the request each triggers", () => {
    const rows = parseAccStatsJournal(
      journal(
        status,
        toolResult("r1", "context_status"),
        compress,
        summary("s-1", { tokensBefore: 100_000, tokensAfter: 20_000, summaryTokens: 500, statusTokens: 300, hints: 2 }),
        toolResult("r2", "compress_context"),
        afterCompress,
      ),
    );
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row.id).toBe("s-1");
    expect(row.cwd).toBe("/repo/demo");
    expect(row.model).toBe("test/model");
    expect(row.compressedTokens).toBe(80_000);
    expect(row.activeTokensAfter).toBe(20_000);
    expect(row.summaryTokens).toBe(500);
    expect(row.statusTokens).toBe(300);
    expect(row.hints).toBe(2);
    // status (m1) + next request (m2) + compress (m2, deduped) + next request (m4)
    expect(row.extraInput).toBe(300);
    expect(row.extraOutput).toBe(30);
    expect(row.extraCacheRead).toBe(1000);
    expect(row.extraCacheWrite).toBe(0);
    expect(row.extraCost).toBeCloseTo(0.01 + 0.02 + 0.03, 10);
    // One request after the fold; saving priced at the compress call's cache-read rate.
    expect(row.requestsAfter).toBe(1);
    expect(row.savedTokens).toBe(80_000);
    expect(row.savedCost).toBeCloseTo(80_000 * 2e-6, 10);
  });

  test("one message carrying both calls is billed once", () => {
    const both = assistant("m1", ["context_status", "compress_context"], { totalTokens: 1000, costTotal: 0.01 });
    const rows = parseAccStatsJournal(
      journal(both, summary("s-2", { tokensBefore: 50, tokensAfter: 40 }), afterCompress),
    );
    expect(rows[0].extraInput).toBe(200);
    expect(rows[0].extraCost).toBeCloseTo(0.04, 10);
  });

  test("pre-telemetry journals report unknown instead of zero", () => {
    const rows = parseAccStatsJournal(journal(compress, summary("s-3", { tokensBefore: 10, tokensAfter: 4 })));
    expect(rows[0].summaryTokens).toBeNull();
    expect(rows[0].statusTokens).toBeNull();
    expect(rows[0].hints).toBeNull();
    expect(rows[0].requestsAfter).toBe(0);
    expect(rows[0].savedTokens).toBe(0);
  });

  test("torn tail lines and non-ACC lines are ignored", () => {
    const text = `${journal(summary("s-4", { tokensBefore: 10, tokensAfter: 4 }))}\n{"type":"message","id":"torn"`;
    expect(parseAccStatsJournal(text).map((r) => r.id)).toEqual(["s-4"]);
  });

  test("a zero recorded cost is repriced from the supplied catalog rate", () => {
    const free = assistant("m1", ["context_status"], { totalTokens: 1000, costTotal: 0 });
    const atListRate: UsagePricer = (_provider, _model, usage) => ({
      input: usage.input / 1000,
      output: usage.output / 1000,
      cacheRead: 0,
      cacheWrite: 0,
      total: (usage.input + usage.output) / 1000,
    });
    const rows = parseAccStatsJournal(journal(free, summary("s-5", { tokensBefore: 10, tokensAfter: 4 })), atListRate);
    // 100 input + 10 output tokens at 1e-3 each.
    expect(rows[0].extraCost).toBeCloseTo(0.11, 10);
  });

  test("audits page faults, measured net ROI, and steady-state prefix retention", () => {
    const readTurn = (id: string, callId: string, path: string, prompt: { input: number; cacheRead: number }, cost: { input: number; cacheRead: number }) => [
      {
        type: "message",
        id,
        message: {
          role: "assistant",
          provider: "p",
          model: "m",
          content: [{ type: "toolCall", id: callId, name: "read", arguments: { path } }],
          usage: {
            input: prompt.input,
            output: 10,
            cacheRead: prompt.cacheRead,
            cacheWrite: 0,
            totalTokens: prompt.input + prompt.cacheRead + 10,
            cost: { input: cost.input, output: 0.001, cacheRead: cost.cacheRead, cacheWrite: 0, total: cost.input + cost.cacheRead + 0.001 },
          },
        },
      },
      {
        type: "message",
        id: `${id}-res`,
        message: { role: "toolResult", toolCallId: callId, toolName: "read", content: [{ type: "text", text: "data" }] },
      },
    ];
    const editTurn = (id: string, callId: string, path: string, prompt: { input: number; cacheRead: number }) => [
      {
        type: "message",
        id,
        message: {
          role: "assistant",
          provider: "p",
          model: "m",
          content: [{ type: "toolCall", id: callId, name: "edit", arguments: { path } }],
          usage: {
            input: prompt.input,
            output: 10,
            cacheRead: prompt.cacheRead,
            cacheWrite: 0,
            totalTokens: prompt.input + prompt.cacheRead + 10,
            cost: { input: prompt.input * 1e-6, output: 0.001, cacheRead: prompt.cacheRead * 1e-7, cacheWrite: 0, total: prompt.input * 1e-6 + prompt.cacheRead * 1e-7 + 0.001 },
          },
        },
      },
      {
        type: "message",
        id: `${id}-res`,
        message: { role: "toolResult", toolCallId: callId, toolName: "edit", content: [{ type: "text", text: "ok" }] },
      },
    ];

    const text = journal(
      ...readTurn("r1", "c1", "/repo/demo/a.ts", { input: 100_000, cacheRead: 0 }, { input: 0.1, cacheRead: 0 }),
      ...readTurn("r2", "c2", "/repo/demo/b.ts", { input: 10_000, cacheRead: 100_000 }, { input: 0.01, cacheRead: 0.01 }),
      {
        type: "message",
        id: "cmp",
        message: {
          role: "assistant",
          provider: "p",
          model: "m",
          content: [{ type: "toolCall", id: "cc", name: "compress_context", arguments: {} }],
          usage: {
            input: 10_000,
            output: 1000,
            cacheRead: 110_000,
            cacheWrite: 0,
            totalTokens: 121_000,
            cost: { input: 0.01, output: 0.002, cacheRead: 0.011, cacheWrite: 0, total: 0.023 },
          },
        },
      },
      {
        type: "custom",
        id: "s-audit",
        customType: "accSummary",
        data: {
          summary: "folded a and b",
          index: [],
          meta: { createdAt: 1_760_000_000_000, depth: 0, method: "normal", keepIds: [], compressedIds: ["r1-res", "r2-res"], supersedes: [], tokensBefore: 100_000, tokensAfter: 10_000 },
        },
      },
      { type: "message", id: "cmp-res", message: { role: "toolResult", toolCallId: "cc", toolName: "compress_context", content: [{ type: "text", text: "ok" }] } },
      // Turn 1 after fold: re-read a.ts (page fault), prompt dropped from 120k to 30k (20k cacheRead + 10k input).
      ...readTurn("after1", "ca1", "a.ts:10-20", { input: 10_000, cacheRead: 20_000 }, { input: 0.01, cacheRead: 0.002 }),
      // Turn 2 after fold: edit b.ts, then turn 3 reads b.ts -> should NOT count as a page fault.
      ...editTurn("after2", "ca2", "b.ts", { input: 2_000, cacheRead: 30_000 }),
      ...readTurn("after3", "ca3", "b.ts", { input: 1_000, cacheRead: 30_000 }, { input: 0.001, cacheRead: 0.003 }),
    );

    const rows = parseAccStatsJournal(text);
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row.pageFaults).toBe(1);
    expect(row.promptDropTokens).toBe(90_000);
    // saved = 90_000 * 3 * 1e-7 = 0.027; capex = 10_000 * (1e-6 - 1e-7) + 0.002 = 0.011 -> net = 0.016
    expect(row.netSavedCost).toBeCloseTo(0.016, 6);
    // Steady turns after fold: after2 (30k / 30k = 1.0) and after3 (30k / 32k = 0.9375); after1 excluded (crossed boundary).
    expect(row.prefixRetention).toBeCloseTo((1 + 30_000 / 32_000) / 2, 6);
  });

  test("promptDropTokens and netSavedCost stay null when model changes after fold", () => {
    const text = journal(
      {
        type: "message",
        id: "cmp",
        message: {
          role: "assistant",
          provider: "provider-a",
          model: "model-a",
          content: [{ type: "toolCall", id: "cc", name: "compress_context", arguments: {} }],
          usage: {
            input: 100_000,
            output: 1000,
            cacheRead: 0,
            cacheWrite: 0,
            totalTokens: 101_000,
            cost: { input: 0.1, output: 0.002, cacheRead: 0, cacheWrite: 0, total: 0.102 },
          },
        },
      },
      {
        type: "custom",
        id: "s-cross",
        customType: "accSummary",
        data: {
          summary: "folded",
          index: [],
          meta: { createdAt: 1_760_000_000_000, depth: 0, method: "normal", keepIds: [], compressedIds: [], supersedes: [], tokensBefore: 90_000, tokensAfter: 10_000 },
        },
      },
      {
        type: "message",
        id: "after-other-model",
        message: {
          role: "assistant",
          provider: "provider-b",
          model: "model-b",
          content: [{ type: "text", text: "ok" }],
          usage: {
            input: 10_000,
            output: 500,
            cacheRead: 0,
            cacheWrite: 0,
            totalTokens: 10_500,
            cost: { input: 0.05, output: 0.01, cacheRead: 0, cacheWrite: 0, total: 0.06 },
          },
        },
      },
    );

    const rows = parseAccStatsJournal(text);
    expect(rows).toHaveLength(1);
    expect(rows[0].promptDropTokens).toBeNull();
    expect(rows[0].netSavedCost).toBeNull();
  });
});

describe("runtime telemetry recording", () => {
  // The pull and the compress it feeds never share a request: the model sees the
  // tool result, then answers with compress_context. A per-request reset of the
  // count left every journal's statusTokens null (2026-11-09).
  test("statusTokens survives the request boundary between pull and compress", async () => {
    const entries: SessionEntry[] = [];
    const view: AgentMessage[] = [];
    for (const id of ["e0", "e1", "e2"]) {
      const message = { role: "user", content: "x".repeat(100), timestamp: 1 } as never as AgentMessage;
      entries.push({ type: "message", id, message } as never as SessionEntry);
      view.push(message);
    }
    const writes: AccSummaryData[] = [];
    const state = new AccRuntimeState({
      countTokens: (t: string) => t.length,
      // Local request total (anchor arithmetic): the three 100-char blocks.
      countMessages: (msgs) => msgs.reduce((n, m) => n + ("content" in m && typeof m.content === "string" ? m.content.length : 0), 0),
      sink: { appendCustomEntry: (_type: string, data: AccSummaryData) => (writes.push(data), "s1") },
      getEntries: () => entries,
      // v11: the L1 floor gates both tools; keep the small fixture past it.
      params: { minCompress: 0, l1: 10, l2: 100_000, l3: 200_000, tailTurns: 0, tailTokens: 0, tailUserMessages: 0 },
    });
    state.projectView(view);
    const pulled = state.status();
    if (!pulled.ok) throw new Error(pulled.error);
    state.projectView(view); // next request: the compress call arrives here

    const out = await state.compress({ summary: "s" });
    expect(out.ok).toBe(true);
    expect(writes).toHaveLength(1);
    expect(writes[0].meta.statusTokens).toBe(pulled.text.length);
  });
});

describe("catalog pricing fallback", () => {
  const usage = (input: number, output: number, cacheRead: number, cacheWrite: number): Usage => ({
    input,
    output,
    cacheRead,
    cacheWrite,
    totalTokens: input + output + cacheRead + cacheWrite,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
  });

  test("a subscription 0 card is priced at the same id's list rate", () => {
    // zhipu-coding-plan carries an explicit 0 card; the bundled `zai` row prices
    // the model at list rate, which is what an API-equivalent estimate reports.
    const cost = priceUsage("zhipu-coding-plan", "glm-5.3", usage(1_000_000, 0, 0, 0), 0);
    expect(cost?.total ?? 0).toBeGreaterThan(0);
  });

  test("a model no bundled row prices stays at zero", () => {
    // The catalog prices kimi-code/k3.1-pro since 18.20.0, and the fallback
    // resolves a price by exact model id across every bundled provider — so the
    // "no bundled row" case needs an id the catalog has never carried.
    expect(priceUsage("kimi-code", "zzz-model-without-catalog-row", usage(1000, 100, 0, 0), 0)).toBeNull();
  });
});

describe("breakeven turns & manifest age", () => {
  test("estimateBreakevenTurns handles implicit cache, explicit cacheWrite, and edge cases", () => {
    // DeepSeek 50:1 implicit cache: input=1, cacheRead=0.02, output=2
    const ds = estimateBreakevenTurns({
      activeTokens: 200_000,
      target: 100_000,
      cost: { input: 1, output: 2, cacheRead: 0.02, cacheWrite: 0 },
    });
    expect(ds).toBeGreaterThan(20);
    // Claude explicit cacheWrite: input=3, cacheWrite=3.75, cacheRead=0.3, output=15
    const claude = estimateBreakevenTurns({
      activeTokens: 200_000,
      target: 100_000,
      cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
    });
    expect(claude).toBeGreaterThan(10);
    expect(estimateBreakevenTurns({ activeTokens: 80_000, target: 100_000, cost: { input: 1, output: 2, cacheRead: 0.02, cacheWrite: 0 } })).toBeNull();
    expect(estimateBreakevenTurns({ activeTokens: 200_000, target: 100_000, cost: null })).toBeNull();
  });

  test("context_status renders breakeven and age while ephemeral omits breakeven", () => {
    const rs = {
      tier: "L2" as const,
      method: "normal" as const,
      pendingStrong: false,
      zoneTokens: 0,
      activeTokens: 200_000,
      projectedTokens: 260_000,
      activeBlocks: 4,
      breakevenTurns: 18,
      manifestText: "b1 | 50000 | 3t | read: foo.ts",
    };
    const status = renderStatusText(rs, ACC_DEFAULT_PARAMS);
    expect(status).toContain("breakeven≈18t");
    expect(status).toContain("bN | tokens | age | intent");
    const eph = renderEphemeralMessage(rs, ACC_DEFAULT_PARAMS);
    expect(typeof eph.content === "string" ? eph.content : "").not.toContain("breakeven≈");
  });

  test("manifest age counts user turns rather than assistant/result groups", () => {
    const entries: SessionEntry[] = [];
    const view: AgentMessage[] = [];
    const pushMsg = (id: string, message: Record<string, unknown>) => {
      entries.push({ type: "message", id, message } as never as SessionEntry);
      view.push(message as never as AgentMessage);
    };
    // Turn 2 (oldest): user + assistant(read) + toolResult
    pushMsg("u0", { role: "user", content: "turn 0", timestamp: 1 });
    pushMsg("a0", { role: "assistant", content: [{ type: "toolCall", id: "c0", name: "read", arguments: { path: "old.ts" } }], timestamp: 2 });
    pushMsg("r0", { role: "toolResult", toolCallId: "c0", toolName: "read", content: [{ type: "text", text: "A".repeat(120) }], timestamp: 3 });
    // Turn 1: user + assistant(read) + toolResult
    pushMsg("u1", { role: "user", content: "turn 1", timestamp: 4 });
    pushMsg("a1", { role: "assistant", content: [{ type: "toolCall", id: "c1", name: "read", arguments: { path: "prev.ts" } }], timestamp: 5 });
    pushMsg("r1", { role: "toolResult", toolCallId: "c1", toolName: "read", content: [{ type: "text", text: "B".repeat(110) }], timestamp: 6 });
    // Turn 0 (current): user only
    pushMsg("u2", { role: "user", content: "turn 2", timestamp: 7 });

    const state = new AccRuntimeState({
      countTokens: (t: string) => t.length,
      countMessages: (msgs) => msgs.reduce((n, m) => n + ("content" in m && typeof m.content === "string" ? m.content.length : 100), 0),
      sink: { appendCustomEntry: () => "s1" },
      getEntries: () => entries,
      params: { minCompress: 0, l1: 10, l2: 100_000, l3: 200_000, tailTurns: 0, tailTokens: 0, tailUserMessages: 1 },
    });
    state.projectView(view);
    const pulled = state.status();
    if (!pulled.ok) throw new Error(pulled.error);
    expect(pulled.text).toContain('| 1t | read: {"path":"prev.ts"}');
    expect(pulled.text).toContain('| 2t | read: {"path":"old.ts"}');
  });
});
