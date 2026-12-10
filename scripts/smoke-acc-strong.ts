// ACC T6 smoke: level-2 strong compression + pending-strong state (spec
// §5.2/§6/§7/§9, acceptance 6/11/14-partial). Single-process bun run.
//
// Layers:
//   A  the §5.2 two-axis decision table as one function: zone line strict >,
//      riding only above L1, >L3 strong regardless of the zone axis
//   B  pendingStrong is a derived state only: the zone over its line annotates
//      whatever surface already exists (context_status today) but never injects
//      on its own — tier none and the L1..L2 band stay silent even while it is
//      set; a crossed milestone carries the new strong-reset wording
//   C  strong execution (acceptance 6): S1{a}+S2{b} -> M folds c — M inherits
//      the full compressedIds/index union, supersedes both, depth 1, zone
//      collapses to one render; rebuildAccState agrees without walking chains;
//      multi-layer M -> M2 reaches depth 2; the persisted index keeps the
//      full folded set after rebuild (it no longer renders; recall is gone)
//   D  riding rules on the execution path: pending + active <= L1 stays normal
//      (no riding, zone keeps appending); >L3 goes strong directly with an
//      empty zone (no supersede, depth 1)
//   E  pure reset (§6.6 exception): strong with an empty compressed set
//      submits on the old-summaries budget basis; the normal path rejects the
//      same shape with zero side effects (acceptance 14 first half)
//   F  keep does not inherit (acceptance 11): last round's kept blocks are
//      ordinary candidates again and get folded when not re-kept
//   G  real SessionManager round-trip: JSONL carries supersedes/depth/method,
//      reopen + rebuildAccState restores the single-block zone
//   H  end-to-end mock-model session: the same compress_context tool and
//      schema drives both compressions (model-agnostic); annotation reaches
//      the wire; post-strong projection shows exactly one zone render
//   I  base boundary swallow on a real journal (acceptance 13/21/23):
//      base -> S1 -> S2 keeps supersedesBase/own rewrite time, the merged body
//      stays under the extended budget, reopen rebuilds the same zone, and
//      rewinding one generation at a time restores S1 then the base itself
//
// All session data lands under the OMP_PROFILE=omp-desktop-test profile only
// (asserted against the active agentDir); the smoke deletes its own session
// directory at the end.
// Usage: OMP_PROFILE=omp-desktop-test bun run scripts/smoke-acc-strong.ts
import { TEST_PROFILE } from "./smoke-profile.ts";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { getAgentDir } from "@oh-my-pi/pi-utils";
import { Tokenizer } from "@oh-my-pi/pi-agent-core";
import type { AgentMessage } from "@oh-my-pi/pi-agent-core";
import type { SessionEntry } from "@oh-my-pi/pi-coding-agent";

import {
	AccRuntimeState,
	createAccProjectionExtension,
	createCompressContextTool,
} from "../host/acc-runtime.ts";
import { computeRoundPlan, type AccParams } from "../host/acc-plan.ts";
import type { AccSummaryData, CompressOutcome, CompressRejection } from "../host/acc-runtime.ts";
import { assertToolPairing, renderCompactionBlock } from "../host/acc-projection.ts";
import { rebuildAccState } from "../host/acc-persist.ts";

assert.equal(process.env.OMP_PROFILE, TEST_PROFILE, "run with OMP_PROFILE=omp-desktop-test (never the default profile)");
// Dynamic import exception: the coding-agent module resolves agentDir at import
// time, so the profile must be active before the module loads (T2/probe precedent).
const { createAgentSession, SessionManager, Settings, AgentRegistry } = await import("@oh-my-pi/pi-coding-agent");
const { AuthStorage } = await import("@oh-my-pi/pi-coding-agent/session/auth-storage");
const { ModelRegistry } = await import("@oh-my-pi/pi-coding-agent/config/model-registry");
const { createMockModel, registerMockApi } = await import("@oh-my-pi/pi-ai/providers/mock");
registerMockApi();

// Real tokenizer (spec §8): native encoding, not the byte-estimate fallback.
const glm5 = new Tokenizer({ tokenizer: "glm5" });
const countTokens = (s: string) => glm5.countTokens(s);

function accepted(r: CompressOutcome | CompressRejection): CompressOutcome {
	if (!r.ok) assert.fail(`expected success, got: ${JSON.stringify(r)}`);
	return r;
}
function rejected(r: CompressOutcome | CompressRejection): CompressRejection {
	if (r.ok) assert.fail(`expected a rejection, got: ${JSON.stringify(r)}`);
	return r;
}

/** First text block of a tool result content (string or block array; T3 helper). */
function resultText(content: unknown): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content.map((c) => (typeof c === "object" && c !== null && "text" in c ? String(c.text) : "")).join("");
}

/** Text of a wire/projection user message regardless of content shape (string or blocks). */
function textOf(m: { role: string; content: unknown }): string {
	return typeof m.content === "string" ? m.content : resultText(m.content);
}

/** Text padded to at least `target` tokens (deterministic for the glm5 encoding). */
function tokenText(target: number, seed = "retired investigation record with exact values. "): string {
	let text = "";
	while (countTokens(text) < target) text += seed;
	return text;
}

/** Journal block text of roughly `target` tokens. */
function blockText(i: number, target: number): string {
	let text = `journal block ${i}: `;
	while (countTokens(text) < target) text += "detailed parser investigation notes with exact values. ";
	return text;
}
// v10: the compress entry speaks bN short refs (spec §3); fixtures pin entry ids.
const R = (st: { shortRef(id: string): string | undefined }, ids: string[]): string[] => ids.map((id) => st.shortRef(id)!);
type FixtureEntry =
	| { type: "message"; id: string; message: AgentMessage }
	| { type: "custom"; id: string; customType: string; data: unknown };

interface Fixture {
	state: AccRuntimeState;
	writes: AccSummaryData[];
	entries: FixtureEntry[];
	view: AgentMessage[];
}

let fixtureSeq = 0;

/**
 * Fixture: user blocks of ~`blockTokens` tokens each over a fake sink that
 * ALSO journals the accSummary custom entries, so rebuildAccState runs on the
 * same data a real journal would hold. `contextWindow` sets the §5.2 zone line
 * (window × 35%); 0 = no zone axis.
 */
function makeFixture(params: Partial<AccParams>, blocks: number[], contextWindow = 0, blockTokens = 400): Fixture {
	const writes: AccSummaryData[] = [];
	const entries: FixtureEntry[] = [];
	const sink = {
		appendCustomEntry: (customType: string, data: unknown) => {
			const id = `s${++fixtureSeq}`;
			writes.push({ ...(data as Omit<AccSummaryData, "id">), id });
			entries.push({ type: "custom", id, customType, data });
			return id;
		},
	};
	const view: AgentMessage[] = [];
	blocks.forEach((_, i) => {
		const message = {
			role: "user",
			content: blockText(i, blockTokens),
			timestamp: 1_700_000_000_000 + i,
		} as never as AgentMessage;
		entries.push({ type: "message", id: `e${i}`, message });
		view.push(message);
	});
	const state = new AccRuntimeState({
		countTokens,
		sink,
		getEntries: () => entries as never as SessionEntry[],
		contextWindow,
		params,
	});
	return { state, writes, entries, view };
}

/** Append more journal blocks to a live fixture (entries + view stay aligned). */
function addBlocks(fx: Fixture, count: number, blockTokens = 400): void {
	const base = fx.entries.filter((e) => e.type === "message").length;
	for (let i = 0; i < count; i++) {
		const message = {
			role: "user",
			content: blockText(base + i, blockTokens),
			timestamp: 1_700_000_100_000 + base + i,
		} as never as AgentMessage;
		fx.entries.push({ type: "message", id: `e${base + i}`, message });
		fx.view.push(message);
	}
}

const NO_TAIL: Partial<AccParams> = { tailTurns: 0, tailTokens: 0, tailUserMessages: 0 };
const PARAMS = { l1: 1_000, l2: 2_000, l3: 3_000, minCompress: 0, target: 1_000_000, ...NO_TAIL } as const;

/** The ephemeral text of the latest projection (asserts its user-role tail position). */
function ephemeralText(fx: Fixture): string {
	const m = fx.state.lastProjected.at(-1)!;
	assert.equal(m.role, "user", "ephemeral rides a user-role message at the end");
	return textOf(m);
}

/**
 * Rendered size of one zone block — header + summary only (the index no
 * longer renders), so the summary text alone sizes the block. Used to place
 * the window limit strictly between one and two such blocks, so the
 * pending-strong flip happens exactly after round 2.
 */
function zoneBlockSize(summaryTokens: number): number {
	const block: AccSummaryData = {
		id: "s?",
		summary: tokenText(summaryTokens),
		index: [],
		meta: { createdAt: 0, depth: 0, method: "normal", keepIds: [], compressedIds: [], supersedes: [], tokensBefore: 0, tokensAfter: 0 },
	};
	return countTokens(renderCompactionBlock(block));
}

// --- A: two-axis decision table (§5.2 rows 4-6) --------------------------------------------

{
	const zone = (tokens: number, limitTokens: number) => ({ tokens, limitTokens });
	// Row 5: over the line AND active > L1 -> rides strong.
	assert.deepEqual(computeRoundPlan(1_001, PARAMS, zone(100, 99)), { tier: "L1", method: "strong", pendingStrong: true });
	assert.deepEqual(computeRoundPlan(2_500, PARAMS, zone(9_999, 1)), { tier: "L2", method: "strong", pendingStrong: true });
	// Row 6: over the line at or under L1 -> annotated but NOT riding.
	assert.deepEqual(computeRoundPlan(1_000, PARAMS, zone(9_999, 1)), { tier: "none", method: "normal", pendingStrong: true });
	assert.deepEqual(computeRoundPlan(999, PARAMS, zone(9_999, 1)), { tier: "none", method: "normal", pendingStrong: true });
	// Zone exactly at its line is NOT over (strict >, acceptance-19-style boundary).
	assert.deepEqual(computeRoundPlan(1_500, PARAMS, zone(100, 100)), { tier: "L1", method: "normal", pendingStrong: false });
	// Row 4: past L3 the method is strong regardless of the zone axis.
	assert.deepEqual(computeRoundPlan(3_001, PARAMS, zone(0, 9_999)), { tier: "L3", method: "strong", pendingStrong: false });
	assert.deepEqual(computeRoundPlan(3_001, PARAMS, zone(9_999, 1)), { tier: "L3", method: "strong", pendingStrong: true });
	// limit 0 = unknown window: the zone axis never fires.
	assert.deepEqual(computeRoundPlan(1_500, PARAMS, zone(9_999, 0)), { tier: "L1", method: "normal", pendingStrong: false });
	console.log("ok: A two-axis table — riding only over-L1+over-line; =line is not pending; >L3 strong regardless");
}

// --- B: ephemeral annotation (§5.2/§7) ------------------------------------------------------

{
	// Window sized so the limit sits strictly between one and two seeded zone
	// blocks: after round 1 the zone is under, after round 2 over.
	const one = zoneBlockSize(120);
	const limit = Math.floor(one + one / 3);
	const window = Math.ceil(limit / 0.35);
	const fx = makeFixture({ ...PARAMS }, [0, 0, 0, 0], window);

	fx.state.projectView(fx.view); // active 4x406 > l1, <= l2: tier L1, zone empty
	// v11: tier L1 without pending-strong is the silent band — nothing injected.
	assert.ok(!JSON.stringify(fx.state.lastProjected).includes("[compress-hint]"), "silent in L1 while the zone is under its line");

	accepted(await fx.state.compress({ keep: R(fx.state, ["e1", "e2", "e3"]), summary: tokenText(120) })); // S1{e0}
	fx.state.projectView(fx.view); // active 3x406 > l1, zone ~one < limit
	assert.ok(!fx.state.roundStatus!.pendingStrong, "annotation still absent under the line after one zone block");
	assert.ok(fx.state.roundStatus!.zoneTokens > 0 && fx.state.roundStatus!.zoneTokens < limit, "fixture zone really is under the line");

	// Second round folds two of the three surviving blocks, so the projected
	// total (one active block + two zone blocks) stays at or under L1 while
	// the zone crosses its line.
	accepted(await fx.state.compress({ keep: R(fx.state, ["e2"]), summary: tokenText(120) })); // S2{e1,e3}
	fx.state.projectView(fx.view);
	assert.ok(fx.state.roundStatus!.zoneTokens > limit, "fixture zone really is over the line after two blocks");

	// Row 6: the total sits at or under L1 (one active block + the zone) while
	// the zone stays over its line — the state is derived and injects nothing.
	fx.state.projectView(fx.view);
	assert.equal(fx.state.roundStatus!.tier, "none");
	assert.ok(fx.state.roundStatus!.pendingStrong, "row 6: zone over the line at tier none");
	assert.ok(
		!JSON.stringify(fx.state.lastProjected).includes("[compress-hint]"),
		"row 6: pendingStrong alone must not inject an ephemeral",
	);
	assert.equal(fx.state.status().ok, false, "tier none stays below the context_status floor");

	// Row 5: grow active past L1 (+1 block: 812+zone > 1000) — method flips to
	// strong, but the L1..L2 band is silent: nothing injects on the state alone.
	addBlocks(fx, 1);
	fx.state.projectView(fx.view);
	assert.equal(fx.state.roundStatus!.tier, "L1");
	assert.ok(fx.state.roundStatus!.pendingStrong);
	assert.equal(fx.state.roundStatus!.method, "strong", "row 5: riding over L1");
	assert.ok(
		!JSON.stringify(fx.state.lastProjected).includes("[compress-hint]"),
		"row 5: the L1 band stays silent even with pendingStrong",
	);

	// The dashboard shows the state live, with the strong-reset wording.
	const dashboard = fx.state.status();
	assert.ok(dashboard.ok, "the L1 floor admits context_status");
	assert.match(dashboard.text, /Pending strong/);
	assert.match(dashboard.text, /old compression zone folds into a single new summary block/);
	assert.match(dashboard.text, /not written into the new summary is lost/);

	// A different injection (a crossed milestone) carries the same note — and
	// still fires only once, so the state never turns into a standing line.
	addBlocks(fx, 3); // 5 active blocks + zone > l2: the L2 band opens
	fx.state.projectView(fx.view);
	assert.equal(fx.state.roundStatus!.tier, "L2");
	const text = ephemeralText(fx);
	assert.match(text, /\[compress-hint\] tier=L2 compress=strong .*milestone=\d+\/10/, "the milestone injection fires");
	assert.ok(text.includes("Pending strong"), "the milestone carries the pending-strong note");
	fx.state.projectView([...fx.view]);
	assert.ok(
		!JSON.stringify(fx.state.lastProjected).includes("[compress-hint]"),
		"an unchanged round never repeats the milestone: pendingStrong does not sustain an injection",
	);
	console.log("ok: B pendingStrong — derived only; silent at tier none and in the L1 band; context_status + milestones carry the note once");
}

// --- C: strong execution + inheritance + rebuild (acceptance 6) ----------------------------

{
	// Zone line between one and two seeded blocks; summaries 120 tokens each,
	// the strong summary 220 (budget at round 3 = (500 + zone)/3 keeps it legal).
	const one = zoneBlockSize(120);
	const limit = Math.floor(one + one / 3);
	const window = Math.ceil(limit / 0.35);
	// l3 4000 sits above the round-1 active total (6 x ~506) so rounds 1-2 stay normal.
	const fx = makeFixture({ ...PARAMS, l3: 4_000 }, [0, 0, 0, 0, 0, 0], window, 500);

	fx.state.projectView(fx.view);
	accepted(await fx.state.compress({ keep: R(fx.state, ["e1", "e2", "e3", "e4", "e5"]), summary: tokenText(120) })); // S1{e0}
	fx.state.projectView(fx.view);
	assert.ok(!fx.state.roundStatus!.pendingStrong, "one zone block: under the line");
	accepted(await fx.state.compress({ keep: R(fx.state, ["e2", "e3", "e4", "e5"]), summary: tokenText(120) })); // S2{e1}
	const [s1, s2] = fx.writes;
	assert.equal(s2.meta.method, "normal");

	fx.state.projectView(fx.view);
	assert.ok(fx.state.roundStatus!.pendingStrong, "two zone blocks: over the line");
	assert.equal(fx.state.roundStatus!.method, "strong", "active 4x500 > l1: round 3 rides strong");
	const out3 = accepted(await fx.state.compress({ keep: R(fx.state, ["e3", "e4", "e5"]), summary: tokenText(220) })); // M{e2}
	const m = fx.writes[2];
	assert.equal(m.meta.method, "strong");
	assert.deepEqual(m.meta.supersedes, [s1.id, s2.id], "M supersedes every unsuperseded zone block");
	assert.equal(m.meta.depth, 1, "depth+1 past the superseded generation");
	assert.deepEqual([...m.meta.compressedIds].sort(), ["e0", "e1", "e2"].sort(), "compressedIds = inherited union + this round's fold");
	assert.deepEqual(m.index.map((l) => l.id).sort(), ["e0", "e1", "e2"].sort(), "index holds the full inherited set (recall data layer)");
	assert.deepEqual(fx.state.zone.map((z) => z.id), [m.id], "runtime zone collapses to the single strong block");
	assert.ok(fx.state.compressed.has("e0") && fx.state.compressed.has("e1") && fx.state.compressed.has("e2"));
	assert.equal(out3.compressed.blocks, 1, "only e2 was newly folded this round");

	// Rebuild from the journal-shaped entries: no supersedes-chain walking.
	let rebuilt = rebuildAccState(fx.entries as never as SessionEntry[]);
	assert.equal(rebuilt.degraded, false);
	assert.deepEqual(rebuilt.zone.map((z) => z.id), [m.id]);
	assert.equal(rebuilt.zone[0].meta.depth, 1);
	assert.equal(rebuilt.zone[0].meta.method, "strong");
	assert.deepEqual([...rebuilt.compressedBlockIds].sort(), ["e0", "e1", "e2"].sort());
	assert.deepEqual(rebuilt.zone[0].index.map((l) => l.id).sort(), ["e0", "e1", "e2"].sort(), "M.index survives rebuild with the full set");

	// Projection: exactly one zone render, first, replacing S1/S2; prefix semantics
	// preserved (the new block occupies the zone-head position the old ones held).
	fx.state.projectView(fx.view);
	const projected = JSON.stringify(fx.state.lastProjected);
	assert.equal(projected.split("[acc-summary id=").length - 1, 1, "zone renders as a single block");
	assert.match(textOf(fx.state.lastProjected[0]), /^\[acc-summary id=\S+ .*depth=1 blocks=3 method=strong\]/, "the surviving render is M itself");
	assert.doesNotThrow(() => assertToolPairing(fx.state.lastProjected), "pairing invariant holds after the strong reset");

	// Multi-layer: pending again (M's render over the line), fold the rest -> M2.
	assert.ok(fx.state.roundStatus!.pendingStrong, "M render is over the line again");
	const out4 = accepted(await fx.state.compress({ keep: [], summary: tokenText(220) })); // M2{e3,e4,e5}
	const m2 = fx.writes[3];
	assert.equal(out4.compressed.blocks, 3);
	assert.equal(m2.meta.method, "strong");
	assert.deepEqual(m2.meta.supersedes, [m.id]);
	assert.equal(m2.meta.depth, 2, "second strong generation: depth 2");
	assert.deepEqual([...m2.meta.compressedIds].sort(), ["e0", "e1", "e2", "e3", "e4", "e5"].sort(), "M2 inherits M's full set and adds its own");
	assert.equal(m2.index.length, 6, "M2 index = 3 inherited + 3 new lines");

	rebuilt = rebuildAccState(fx.entries as never as SessionEntry[]);
	assert.deepEqual(rebuilt.zone.map((z) => z.id), [m2.id], "rebuild collapses the chain to M2 alone");
	assert.equal(rebuilt.zone[0].meta.depth, 2);
	assert.deepEqual([...rebuilt.compressedBlockIds].sort(), ["e0", "e1", "e2", "e3", "e4", "e5"].sort(), "all six compressed via M2 — no recursion");
	assert.equal(rebuilt.zone[0].index.length, 6);
	console.log("ok: C strong exec — inheritance/depth/supersede correct at both layers; rebuild chain-free; single render");
}

// --- C2: direct L3 strong tells the model the whole zone is replaced ------------------------

{
	const fx = makeFixture({ ...PARAMS, l3: 8_000 }, Array.from({ length: 14 }, () => 0), 10_000_000, 500);
	fx.state.projectView(fx.view);
	assert.equal(fx.state.roundStatus!.tier, "L2", "initial active history is below L3");
	accepted(await fx.state.compress({ keep: R(fx.state, Array.from({ length: 13 }, (_, i) => `e${i + 1}`)), summary: tokenText(120) }));
	addBlocks(fx, 4, 500);
	fx.state.projectView(fx.view);
	assert.equal(fx.state.roundStatus!.tier, "L3");
	assert.equal(fx.state.roundStatus!.method, "strong");
	assert.equal(fx.state.roundStatus!.pendingStrong, false, "zone is under its budget line");
	assert.ok(JSON.stringify(fx.state.lastProjected).includes("Strong compression replaces the entire compression zone"));
	console.log("ok: C2 direct L3 names the zone-replacement summary obligation");
}

// --- D: riding rules on the execution path -------------------------------------------------

{
	// v11: at or under L1 both tools reject even with the zone over its line —
	// the pending-strong ride is only reachable past L1 (A covers the table row).
	const one = zoneBlockSize(60);
	const limit = Math.floor(one + one / 3);
	const window = Math.ceil(limit / 0.35);
	const fx = makeFixture({ ...PARAMS }, [0, 0, 0, 0], window, 200); // 4 x 200 = 800 <= l1
	fx.state.projectView(fx.view);
	assert.ok(fx.state.roundStatus!.activeTokens <= PARAMS.l1, "fixture active really is at or under L1");
	const r = rejected(await fx.state.compress({ keep: [], summary: tokenText(60) }));
	assert.equal(r.code, "below-l1", "compress rejects at or under L1");
	assert.equal(fx.writes.length, 0, "no zone block written");
	assert.equal(fx.state.status().ok, false, "status rejects at or under L1");

	// Past L3: strong directly, even with an empty zone and a huge window.
	const hot = makeFixture({ ...PARAMS }, [0, 0, 0, 0, 0, 0, 0, 0], 10_000_000, 500); // 8 x 500 = 4000 > l3
	hot.state.projectView(hot.view);
	assert.equal(hot.state.roundStatus!.method, "strong", "row 4: >L3 forces strong regardless of zone");
	accepted(await hot.state.compress({ keep: [], summary: tokenText(500) }));
	const direct = hot.writes[0];
	assert.equal(direct.meta.method, "strong");
	assert.deepEqual(direct.meta.supersedes, [], "nothing to supersede on an empty zone");
	assert.equal(direct.meta.depth, 1, "first strong generation");
	assert.deepEqual(hot.state.zone.map((z) => z.id), [direct.id]);
	console.log("ok: D riding — <=L1 pending stays normal (no collapse); >L3 direct strong on an empty zone");
}

// --- E: pure reset (§6.6 exception, acceptance 14 first half) ------------------------------

{
	const one = zoneBlockSize(120);
	const limit = Math.floor(one + one / 3);
	const window = Math.ceil(limit / 0.35);
	// 5 x 500: after two rounds the active zone (3 x 500) is still past L1, so
	// the keep-everything round rides strong and hits the §6.6 exception.
	const fx = makeFixture({ ...PARAMS }, [0, 0, 0, 0, 0], window, 500);

	fx.state.projectView(fx.view);
	accepted(await fx.state.compress({ keep: R(fx.state, ["e1", "e2", "e3", "e4"]), summary: tokenText(120) })); // S1{e0}
	fx.state.projectView(fx.view);
	accepted(await fx.state.compress({ keep: R(fx.state, ["e2", "e3", "e4"]), summary: tokenText(120) })); // S2{e1}
	const [s1, s2] = fx.writes;
	fx.state.projectView(fx.view);
	assert.ok(fx.state.roundStatus!.pendingStrong);
	assert.equal(fx.state.roundStatus!.method, "strong", "active 3x500 > l1: the pure reset rides strong");
	const zoneBefore = fx.state.roundStatus!.zoneTokens;

	// keep = the entire manifest: empty compressed set, legal only as a strong
	// pure reset whose budget basis is the merged old summaries.
	const summary = tokenText(Math.max(10, Math.floor(zoneBefore / 3) - 15));
	const out = accepted(await fx.state.compress({ keep: R(fx.state, ["e2", "e3", "e4"]), summary }));
	const pure = fx.writes[2];
	assert.equal(pure.meta.method, "strong");
	assert.deepEqual(pure.meta.supersedes, [s1.id, s2.id]);
	assert.equal(pure.meta.depth, 1);
	assert.deepEqual([...pure.meta.compressedIds].sort(), ["e0", "e1"].sort(), "compressedIds = inherited set only");
	assert.deepEqual(pure.index.map((l) => l.id).sort(), ["e0", "e1"].sort(), "index = inherited lines only");
	assert.deepEqual(fx.state.zone.map((z) => z.id), [pure.id]);
	assert.equal(fx.state.manifest!.consumed, true, "a successful pure reset consumes the manifest");
	const rebuilt = rebuildAccState(fx.entries as never as SessionEntry[]);
	assert.deepEqual(rebuilt.zone.map((z) => z.id), [pure.id]);
	assert.deepEqual([...rebuilt.compressedBlockIds].sort(), ["e0", "e1"].sort());

	// Contrast — not pending (huge window), keep everything: rejected, zero side effects.
	const calm = makeFixture({ ...PARAMS }, [0, 0, 0, 0], 10_000_000, 500);
	calm.state.projectView(calm.view);
	const r = rejected(await calm.state.compress({ keep: R(calm.state, ["e0", "e1", "e2", "e3"]), summary: tokenText(10) }));
	assert.equal(calm.writes.length, 0, "zero side effects");
	assert.equal(calm.state.manifest!.consumed, false, "manifest not consumed by a rejection");
	console.log("ok: E pure reset — strong submits on the old-summary basis; normal path rejects keep-everything");
}

// --- F: keep does not inherit (acceptance 11) ----------------------------------------------

{
	const fx = makeFixture({ ...PARAMS }, [0, 0, 0, 0], 10_000_000, 500);
	fx.state.projectView(fx.view);
	accepted(await fx.state.compress({ keep: R(fx.state, ["e1", "e2"]), summary: tokenText(60) })); // S1{e0,e3}
	fx.state.projectView(fx.view);
	assert.ok(
		["e1", "e2"].every((id) => fx.state.roundStatus!.manifestIds.includes(id)),
		"last round's keep ids are plain candidates again (keep does not inherit)",
	);
	accepted(await fx.state.compress({ keep: [], summary: tokenText(60) })); // S2 folds e1,e2
	assert.ok(!fx.state.activeBlocks().some((b) => b.id === "e1" || b.id === "e2"), "not re-kept -> folded");
	assert.ok(fx.state.compressed.has("e1") && fx.state.compressed.has("e2"));
	console.log("ok: F keep-no-inherit — prior keep blocks re-listed and folded when not re-kept");
}

// --- G: real SessionManager round-trip (JSONL fields + reopen rebuild) ---------------------

const cwdG = mkdtempSync(join(tmpdir(), "acc-t6-disk-"));
{
	const one = zoneBlockSize(120);
	const limit = Math.floor(one + one / 3);
	const window = Math.ceil(limit / 0.35);
	const sessionManager = SessionManager.create(cwdG);
	const state = new AccRuntimeState({
		countTokens,
		sink: sessionManager,
		getEntries: () => sessionManager.getEntries(),
		contextWindow: window,
		// l3 4000 sits above the round-1 active total (6 x ~506) so rounds 1-2 stay normal.
		params: { l1: 800, l2: 1_600, l3: 4_000, minCompress: 0, target: 1_000_000, tailTurns: 0, tailTokens: 0, tailUserMessages: 0 },
	});

	// Six 500-token user turns journaled through the real channel.
	const view: AgentMessage[] = [];
	const userIds: string[] = [];
	for (let i = 0; i < 6; i++) {
		const message = { role: "user", content: blockText(i, 500), timestamp: 1_700_000_200_000 + i } as never as AgentMessage;
		userIds.push(sessionManager.appendMessage(message));
		view.push(message);
	}
	// An assistant turn materializes the JSONL (user-only journals stay in
	// memory until then — T2 precedent); complete usage keeps it quiet.
	sessionManager.appendMessage({
		role: "assistant",
		content: [{ type: "text", text: "working" }],
		usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, totalTokens: 15, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
	} as never);

	state.projectView(view);
	accepted(await state.compress({ keep: R(state, userIds.slice(1)), summary: tokenText(120) })); // S1{u0}
	state.projectView(view);
	accepted(await state.compress({ keep: R(state, userIds.slice(2)), summary: tokenText(120) })); // S2{u1}
	state.projectView(view);
	assert.ok(state.roundStatus!.pendingStrong, "zone over the line before the strong round");
	assert.equal(state.roundStatus!.method, "strong", "active 4x500 > l1 800: riding");
	accepted(await state.compress({ keep: R(state, userIds.slice(3)), summary: tokenText(220) })); // M{u2}
	const sessionFile = sessionManager.getSessionFile()!;
	assert.ok(sessionFile.startsWith(getAgentDir()), `session file must stay inside the smoke profile agentDir, got ${sessionFile}`);
	// Cleanup registers BEFORE the section asserts: a failed run must not leak
	// probe session dirs (the SDK journals session_exit at process exit).
	const sessionDir = dirname(sessionFile);
	process.on("exit", () => {
		rmSync(sessionDir, { recursive: true, force: true });
		// Windows can still hold the throwaway cwd when a session handle outlives the
		// test; the temp dir is disposable, and the exit handler below retries after
		// teardown.
		try {
			rmSync(cwdG, { recursive: true, force: true });
		} catch {
			// Windows lock window; the temp dir is disposable
		}
	});
	const raw = await Bun.file(sessionFile).text();
	assert.equal(raw.split('"customType":"accSummary"').length - 1, 3, "three accSummary entries on disk");
	const summaryEntries = sessionManager
		.getEntries()
		.filter((e): e is Extract<SessionEntry, { type: "custom" }> => e.type === "custom" && e.customType === "accSummary");
	assert.equal(summaryEntries.length, 3);
	const [dS1, dS2, dM] = summaryEntries.map((e) => (e.data as AccSummaryData).meta);
	assert.equal(dS1.method, "normal");
	assert.equal(dS2.method, "normal");
	assert.equal(dM.method, "strong", "JSONL meta.method carries the strong marker");
	assert.deepEqual(dM.supersedes, [summaryEntries[0].id, summaryEntries[1].id], "JSONL meta.supersedes lists both replaced blocks");
	assert.equal(dM.depth, 1, "JSONL meta.depth = 1");
	assert.deepEqual([...dM.compressedIds].sort(), [userIds[0], userIds[1], userIds[2]].sort(), "JSONL compressedIds holds the union");

	// Reopen from disk and rebuild: single-block zone, full compressed set.
	const reopened = await SessionManager.open(sessionFile, undefined, undefined, { suppressBreadcrumb: true });
	const rebuilt = rebuildAccState(reopened.getEntries());
	assert.equal(rebuilt.degraded, false);
	assert.deepEqual(rebuilt.zone.map((z) => z.id), [summaryEntries[2].id]);
	assert.equal(rebuilt.zone[0].meta.depth, 1);
	assert.deepEqual([...rebuilt.compressedBlockIds].sort(), [userIds[0], userIds[1], userIds[2]].sort());
	assert.equal(rebuilt.zone[0].index.length, 3, "M.index complete after reopen (recall data layer, T5 stands in)");

	await sessionManager.close();
	rmSync(sessionDir, { recursive: true, force: true });
	assert.ok(!existsSync(sessionDir), "session dir fully removed (incl. lock files)");
	console.log("ok: G disk round-trip — JSONL supersedes/depth/method correct; reopen rebuilds the single-block zone");
}
// Windows can still hold the throwaway cwd when a session handle outlives the
// test; the temp dir is disposable, and the exit handler above retries after
// teardown.
try {
	rmSync(cwdG, { recursive: true, force: true });
} catch {
	// Windows lock window; the temp dir is disposable
}

// --- H: end-to-end mock session — same tool, same schema, strong on the wire ---------------

const cwdH = mkdtempSync(join(tmpdir(), "acc-t6-e2e-"));
{
	const turnText = (label: string, tokens: number) => {
		let text = `${label}: `;
		while (countTokens(text) < tokens) text += "detailed journal text about the parser bug and the failing test. ";
		return text;
	};
	// Window 900 -> zone line 315 tokens: one normal block (header + summary 300,
	// ~325 rendered; the index no longer renders) puts the zone over the line,
	// so the second compress rides strong. The round state is derived only: at
	// the L1 tier nothing injects, so the request rides bare.
	let compressedOnce = false;
	let compressedStrong = false;
	let triggerWire: string | undefined;
	const mock = createMockModel({
		contextWindow: 900,
		handler: (context: { messages: Array<{ role: string; content: unknown }> }) => {
			const users = [...context.messages].reverse().filter((m) => m.role === "user");
			const routed = users.find((m) => !textOf(m).includes("[compress-hint]")) ?? users[0];
			const text = textOf(routed ?? { role: "user", content: "" });
			if (text.includes("compress it now") && !compressedOnce) {
				compressedOnce = true;
				return {
					content: [{ type: "toolCall", name: "compress_context", arguments: { keep: [], summary: tokenText(300) } }] as const,
				};
			}
			if (text.includes("compress again") && !compressedStrong) {
				compressedStrong = true;
				// The request the model compressed from: the user turn must still
				// be on the wire, and pendingStrong alone injected nothing.
				triggerWire = JSON.stringify(context.messages);
				assert.equal(
					users.find((m) => textOf(m).startsWith("[compress-hint]")),
					undefined,
					"pendingStrong alone must not inject an ephemeral on the strong round",
				);
				return {
					content: [{ type: "toolCall", name: "compress_context", arguments: { keep: [], summary: tokenText(300) } }] as const,
				};
			}
			return { content: ["Turn recorded."] as const };
		},
	});
	const sessionManager = SessionManager.create(cwdH);
	const settings = Settings.isolated({ "compaction.enabled": false });
	const state = new AccRuntimeState({
		countTokens,
		sink: sessionManager,
		getEntries: () => sessionManager.getEntries(),
		contextWindow: mock.contextWindow,
		params: { l1: 2_000, l2: 4_000, l3: 6_000, minCompress: 0, target: 1_000_000, tailTurns: 0, tailTokens: 0, tailUserMessages: 0 } as Partial<AccParams>,
	});
	const authStorage = await AuthStorage.create(join(cwdH, "auth.db"));
	authStorage.keys.setRuntime("mock", "mock-key");
	const modelRegistry = new ModelRegistry(authStorage, join(cwdH, "models.yml"));
	const { session } = await createAgentSession({
		cwd: cwdH,
		settings,
		// This fixture keeps the base chain off (isolated pin), so the advisor must be
		// opted back in explicitly or it loses compaction maintenance.
		advisorCompactionEnabled: true,
		model: mock,
		modelRegistry,
		agentRegistry: new AgentRegistry(),
		sessionManager,
		customTools: [createCompressContextTool(state)] as never,
		getApiKey: async () => "mock-key",
		extensions: [createAccProjectionExtension(state, () => sessionManager.getSessionId())] as never,
		disableExtensionDiscovery: true,
		enableMCP: false,
		hasUI: true,
	});

	const assistantCount = () =>
		sessionManager.getEntries().filter((e): e is Extract<SessionEntry, { type: "message" }> => e.type === "message" && e.message.role === "assistant").length;
	const ask = async (text: string, expectAssistants: number) => {
		await session.prompt(text);
		for (let i = 0; i < 1_000 && assistantCount() < expectAssistants; i++) await Bun.sleep(10);
		assert.ok(assistantCount() >= expectAssistants, `turn for "${text.slice(0, 24)}" did not complete`);
	};

await ask(turnText("task one", 2_400), 1);
await ask(turnText("task two", 2_400), 2); // active ~4800 > l2 4000: milestone tier L2 (v11: L1 is silent)
const firstStatus = mock.calls.at(-1)!.context.messages.at(-1)!;
assert.match(textOf(firstStatus as { role: string; content: unknown }), /tier=L2 compress=normal/, "round 1 announced normal");

	await ask("The context is large; compress it now.", 3);
	assert.ok(compressedOnce, "model compressed via the plain tool schema (round 1)");
	const round1 = JSON.parse(
		resultText(
			sessionManager
				.getEntries()
				.filter((e): e is Extract<SessionEntry, { type: "message" }> => e.type === "message")
				.map((e) => e.message as AgentMessage)
				.filter((m): m is Extract<AgentMessage, { role: "toolResult" }> => m.role === "toolResult" && m.toolName === "compress_context")
				.at(-1)!.content,
		),
	) as CompressOutcome;
	assert.equal(round1.ok, true);

	await ask(turnText("task three", 1_200), 4);
	await ask(turnText("task four", 1_200), 5); // active ~2400 > l1, zone over the line
	await ask("compress again", 6);

	const last = mock.calls.at(-1)!.context;
	const wire = JSON.stringify(last.messages);
	// The compressing request itself is the deterministic checkpoint: the user
	// turn is on the wire and the pending-strong state added nothing.
	const trigger = triggerWire;
	assert.ok(trigger !== undefined, "the strong round was triggered by the mock model");
	assert.ok(trigger.includes("compress again"), "the triggering request carried the user turn");
	assert.ok(!trigger.includes("[compress-hint]"), "no standing ephemeral on the triggering request");
	assert.ok(!wire.includes("[compress-hint]"), "the continuation rode bare (no standing ephemeral)");
	assert.equal(wire.split("[acc-summary id=").length - 1, 1, "post-strong wire carries exactly one zone render");
	assert.match(textOf(last.messages[0] as { role: string; content: unknown }), /method=strong/, "the surviving render is the strong block");
	assert.ok(wire.includes('"toolName":"compress_context"'), "the follow-up request is the compress continuation");
	// Folded-turn text legitimately survives inside the zone's index intent
	// lines (T4 precedent): judge only the non-zone messages.
	const nonZone = JSON.stringify(last.messages.filter((m) => !JSON.stringify(m).includes("[acc-summary id=")));
	assert.ok(!nonZone.includes("task one:") && !nonZone.includes("task three:"), "folded turns left the request");

	const sessionFile = sessionManager.getSessionFile()!;
	assert.ok(sessionFile.startsWith(getAgentDir()), `session file must stay inside the smoke profile agentDir, got ${sessionFile}`);
	// Cleanup registers BEFORE the remaining asserts (same leak guard as G).
	const sessionDir = dirname(sessionFile);
	process.on("exit", () => {
		rmSync(sessionDir, { recursive: true, force: true });
		// Windows can still hold the throwaway cwd when a session handle outlives the
		// test; the temp dir is disposable, and the exit handler below retries after
		// teardown.
		try {
			rmSync(cwdH, { recursive: true, force: true });
		} catch {
			// Windows lock window; the temp dir is disposable
		}
	});
	const raw = await Bun.file(sessionFile).text();
	assert.ok(!raw.includes("[compress-hint]"), "no [compress-hint] residue in the session JSONL");
	assert.equal(raw.split('"customType":"accSummary"').length - 1, 2, "two accSummary entries on disk");
	const metas = sessionManager
		.getEntries()
		.filter((e): e is Extract<SessionEntry, { type: "custom" }> => e.type === "custom" && e.customType === "accSummary")
		.map((e) => (e.data as AccSummaryData).meta);
	assert.equal(metas[0].method, "normal");
	assert.equal(metas[1].method, "strong");
	assert.deepEqual(metas[1].supersedes.length, 1, "the strong block superseded the round-1 block");
	assert.equal(metas[1].depth, 1);

	await sessionManager.close();
	rmSync(sessionDir, { recursive: true, force: true });
	assert.ok(!existsSync(sessionDir), "session dir fully removed (incl. lock files)");
	// Windows can still hold the throwaway cwd when a session handle outlives the
	// test; the temp dir is disposable, and the exit handler above retries after
	// teardown.
	try {
		rmSync(cwdH, { recursive: true, force: true });
	} catch {
		// Windows lock window; the temp dir is disposable
	}
	console.log("ok: H e2e — same tool+schema drove normal then strong; pending state rode bare; single zone render; clean journal");
}

// --- I: base boundary swallow (acceptance 13/21/23) ---------------------------------------

/** historyRewriteAt of a rendered zone block (base or strong render body). */
function rewriteAtOf(m: AgentMessage): number | undefined {
	if (typeof m !== "object" || m === null || !("historyRewriteAt" in m)) return undefined;
	return typeof m.historyRewriteAt === "number" ? m.historyRewriteAt : undefined;
}

const cwdI = mkdtempSync(join(tmpdir(), "acc-t6-base-"));
{
	const baseText = tokenText(500, "base boundary summary of the retired parser investigation. ");
	const summarySeed = "later investigation notes about the parser and the failing test. ";
	const sessionManager = SessionManager.create(cwdI);
	const userIds: string[] = [];
	const view: AgentMessage[] = [];
	const appendUser = (i: number) => {
		const message = { role: "user", content: blockText(i, 500), timestamp: 1_700_000_300_000 + i } as never as AgentMessage;
		userIds.push(sessionManager.appendMessage(message as never));
		view.push(message);
	};
	for (let i = 0; i < 4; i++) appendUser(i);
	// Base boundary already on the branch: u0/u1 folded, u2 keeps the tail.
	const baseEntryId = sessionManager.appendCompaction(baseText, undefined, userIds[2], 4096, { tokensAfter: 1_000 });
	await Bun.sleep(5); // keep the entry timestamp strictly older than the summary writes below

	const params = {
		l1: 400,
		l2: 800,
		l3: 900,
		minCompress: 0,
		target: 1_000_000,
		tailTurns: 0,
		tailTokens: 0,
	} as Partial<AccParams>;
	const makeState = (manager: typeof sessionManager) =>
		new AccRuntimeState({
			countTokens,
			sink: manager,
			getEntries: () => manager.getEntries(),
			getBranch: () => manager.getBranch(),
			contextWindow: 1_000,
			params,
		});
	const summaryEntries = () =>
		sessionManager
			.getEntries()
			.filter((e): e is Extract<SessionEntry, { type: "custom" }> => e.type === "custom" && e.customType === "accSummary");

	const state = makeState(sessionManager);
	state.resyncToBranch();
	assert.equal(state.degraded, false, "a base compaction entry is modeled, not degraded");
	assert.deepEqual(state.zone.map((z) => z.id), [baseEntryId], "the zone root is the synthesized base block");
	const baseCreatedAt = state.zone[0].meta.createdAt;
	const baseEntry = sessionManager.getBranch().find((e) => e.id === baseEntryId)!;
	assert.equal(state.zone[0].meta.method, "base");
	assert.equal(baseCreatedAt, Date.parse(baseEntry.timestamp), "base time is the ISO entry timestamp in ms");
	assert.ok(state.compressed.has(userIds[0]) && state.compressed.has(userIds[1]), "the boundary folds its prefix");
	assert.ok(!state.compressed.has(userIds[2]), "the boundary entry itself is retained");

	// Post-restart request view: the retained tail only (the base summary message
	// is dropped by the projection and rendered as the zone root).
	view.splice(0, 2);
	state.projectView(view);
	assert.equal(state.roundStatus!.method, "strong", "active over l3 forces the strong round");
	const s1Out = accepted(await state.compress({ keep: [], summary: tokenText(180, summarySeed) }));
	await Bun.sleep(5);
	const [s1Entry] = summaryEntries();
	const s1 = s1Entry.data as AccSummaryData;
	assert.equal(s1.meta.method, "strong");
	assert.equal(s1.meta.supersedesBase, baseEntryId, "S1 names the base boundary it swallowed");
	assert.deepEqual(s1.meta.supersedes, [], "the base entry is not an accSummary supersede target");
	assert.ok(s1.summary.startsWith(baseText), "the base summary is concatenated into the new body");
	const plainBudget = Math.min(
		Math.floor(s1Out.compressed.tokens / state.params.summaryDivisor),
		state.params.summaryBudgetMax,
	);
	assert.ok(
		countTokens(s1.summary) > plainBudget,
		"without the base-render allowance the merged body would be over budget (acceptance 21)",
	);
	assert.ok(s1.meta.createdAt > baseCreatedAt, "S1's rewrite time is its own write time, not the base time");
	assert.deepEqual([...s1.meta.compressedIds].sort(), [...userIds].sort(), "S1 inherits base coverage plus its folds");

	// The surviving strong render is what invalidates the tail's signatures.
	state.projectView(view);
	assert.equal(rewriteAtOf(state.lastProjected[0]), s1.meta.createdAt, "runtime render uses S1's rewrite time");

	// Second generation: new turns arrive while the strong render is over the
	// zone line and active is past L1 -> riding strong again.
	appendUser(4);
	appendUser(5);
	state.projectView(view);
	assert.equal(state.roundStatus!.method, "strong", "over-line zone + active > L1 rides strong");
	accepted(await state.compress({ keep: [], summary: tokenText(150, summarySeed) }));
	await Bun.sleep(5);
	const [, s2Entry] = summaryEntries();
	const s2 = s2Entry.data as AccSummaryData;
	assert.equal(s2.meta.supersedesBase, baseEntryId, "supersedesBase travels down the strong chain");
	assert.deepEqual(s2.meta.supersedes, [s1Entry.id]);
	assert.ok(s2.meta.createdAt > s1.meta.createdAt, "S2 owns a newer rewrite time");
	assert.ok(s2.summary.includes(baseText), "the swallowed base body survives the second generation");
	assert.deepEqual([...s2.meta.compressedIds].sort(), [...userIds].sort(), "S2 inherits the whole chain");

	// User-only journals stay in memory until an assistant turn materializes the
	// file (the base lazy gate); this one writes the whole body, customs included.
	sessionManager.appendMessage({
		role: "assistant",
		content: [{ type: "text", text: "working" }],
		usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, totalTokens: 15, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
	} as never);

	// Real JSONL: one base boundary, two strong generations, no methods on the
	// base entry, and reopen derives the same single-block zone.
	const sessionFile = sessionManager.getSessionFile()!;
	assert.ok(sessionFile.startsWith(getAgentDir()), `session file must stay inside the smoke profile agentDir, got ${sessionFile}`);
	const sessionDir = dirname(sessionFile);
	process.on("exit", () => {
		rmSync(sessionDir, { recursive: true, force: true });
		// Windows can still hold the throwaway cwd when a session handle outlives
		// the test; the temp dir is disposable.
		try {
			rmSync(cwdI, { recursive: true, force: true });
		} catch {
			// Windows lock window; the temp dir is disposable
		}
	});
	const raw = await Bun.file(sessionFile).text();
	assert.equal(raw.split('"customType":"accSummary"').length - 1, 2, "two strong generations on disk");
	assert.equal(raw.split('"type":"compaction"').length - 1, 1, "one base boundary on disk");
	assert.ok(raw.includes(`"supersedesBase":"${baseEntryId}"`), "supersedesBase is persisted");
	await sessionManager.close();

	const reopened = await SessionManager.open(sessionFile, undefined, undefined, { suppressBreadcrumb: true });
	const rebuilt = rebuildAccState(reopened.getBranch());
	assert.equal(rebuilt.degraded, false);
	assert.deepEqual(rebuilt.zone.map((z) => z.id), [s2Entry.id], "reopen keeps only the newest strong block live");
	assert.equal(rebuilt.zone[0].meta.supersedesBase, baseEntryId);
	assert.equal(rebuilt.zone[0].meta.createdAt, s2.meta.createdAt, "restart keeps S2's own rewrite time");
	assert.deepEqual([...rebuilt.compressedBlockIds].sort(), [...userIds].sort());

	const restarted = makeState(reopened);
	restarted.resyncToBranch();
	restarted.projectView(view);
	const restartedWire = JSON.stringify(restarted.lastProjected);
	assert.ok(!restartedWire.includes("[acc-base]"), "the swallowed base does not revive after reopen");
	assert.equal(rewriteAtOf(restarted.lastProjected[0]), s2.meta.createdAt);

	// Rewind one generation: S1 comes back with its own time, not the base's.
	reopened.branch(s1Entry.id);
	const atS1 = makeState(reopened);
	atS1.resyncToBranch();
	assert.deepEqual(atS1.zone.map((z) => z.id), [s1Entry.id], "rewinding past S2 restores S1");
	assert.equal(atS1.zone[0].meta.supersedesBase, baseEntryId);
	assert.equal(atS1.zone[0].meta.createdAt, s1.meta.createdAt, "S1 keeps its own rewrite time after the rewind");
	atS1.projectView(view.slice(0, 2));
	assert.equal(rewriteAtOf(atS1.lastProjected[0]), s1.meta.createdAt);
	assert.ok(!JSON.stringify(atS1.lastProjected).includes("[acc-base]"), "S1 still swallows the base");

	// Rewind past S1: the base block itself revives with its boundary time.
	reopened.branch(baseEntryId);
	const atBase = makeState(reopened);
	atBase.resyncToBranch();
	assert.deepEqual(atBase.zone.map((z) => z.id), [baseEntryId], "rewinding past S1 revives the base block");
	assert.equal(atBase.zone[0].meta.method, "base");
	assert.equal(atBase.zone[0].meta.createdAt, baseCreatedAt, "the base block restores its boundary timestamp");
	atBase.projectView(view.slice(0, 2));
	const baseWire = JSON.stringify(atBase.lastProjected);
	assert.equal(rewriteAtOf(atBase.lastProjected[0]), baseCreatedAt, "the revived base render uses the boundary time");
	assert.equal(baseWire.split("[acc-base]").length - 1, 1, "exactly one base render after the rewind");
	const retainedWire = JSON.stringify(atBase.lastProjected.filter((m) => m.role === "user" && m.synthetic !== true));
	assert.equal(retainedWire.split("journal block 2:").length - 1, 1, "retained tail renders once beside the base");
	assert.ok(!baseWire.includes("journal block 0:"), "the folded prefix does not resurface");

	await reopened.close();
	rmSync(sessionDir, { recursive: true, force: true });
	assert.ok(!existsSync(sessionDir), "session dir fully removed (incl. lock files)");
	try {
		rmSync(cwdI, { recursive: true, force: true });
	} catch {
		// Windows lock window; the temp dir is disposable
	}
	console.log("ok: I base swallow — supersedesBase/own time across generations; reopen and rewind restore S2/S1/base");
}

console.log("\nALL ACC T6 STRONG COMPRESSION SMOKE CHECKS PASSED");
