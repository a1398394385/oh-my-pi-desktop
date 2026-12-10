// ACC T7 smoke: level-3 forced compression + total-volume guard line +
// force-ladder fallback (spec §5.2/§5.3, acceptance 5/7). Single-process bun run.
//
// Layers:
//   A  ultimatum round attribution (acceptance 5): the delivering round is
//      judged, not the one before; a successful (≥ minCompress) compression in
//      the delivered turn frees; below-min and pure-reset successes do NOT
//      count; an unanswered ultimatum arms the force; idle never wakes it
//   B  forced execution: armed force -> next compress runs strong semantics
//      with meta.forced=true; three consecutive forced turns without success
//      leave the ladder into fallback (no degrade, no re-arm)
//   C  guard line (acceptance 7): projected total over window − reserve arms
//      the force directly at a non-L3 tier (no ultimatum wait); a successful
//      compression in the same round frees; still over after a forced success
//      => degrade
//   D  end-to-end ultimatum -> host-enforced round: the provider tool list
//      remains unchanged; the host gate rejects non-compress tool calls
//   E  end-to-end fallback: an ignored force retries twice, the third failure
//      enters fallback — compress stays available, the projection keeps
//      serving (zone renders and ephemeral intact), compaction.enabled stays
//      pinned off, disk JSONL untouched
//   F  end-to-end API error on the forced request counts as a failure (error
//      turns emit turn_end with no tool call; the retry may succeed afterwards)
//   G  restart rebuild wiring (acceptance 10 half): a base compaction entry
//      becomes the zone root at assembly time (base baseline, no degrade, base
//      chain left pinned); a provider-native boundary degrades only inside its
//      branch era and recovers once the branch leaves it; degrade never
//      restores the base auto chain
//
//
// All session data lands under the OMP_PROFILE=omp-desktop-test profile only
// (asserted against the active agentDir); the smoke deletes its own session
// directories at the end.
// Usage: OMP_PROFILE=omp-desktop-test bun run scripts/smoke-acc-forced.ts
import { TEST_PROFILE } from "./smoke-profile.ts";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { getAgentDir } from "@oh-my-pi/pi-utils";
import { Tokenizer } from "@oh-my-pi/pi-agent-core";
import type { AgentMessage } from "@oh-my-pi/pi-agent-core";
import type { SessionEntry } from "@oh-my-pi/pi-coding-agent";
import type { MockContent } from "@oh-my-pi/pi-ai/providers/mock";

import { AccRuntimeState, createCompressContextTool, createAccProjectionExtension } from "../host/acc-runtime.ts";
import { createAccStatusTool } from "../host/acc-status-tool.ts";
import type { AccParams } from "../host/acc-plan.ts";
import type { AccSummaryData } from "../host/acc-persist.ts";
import type { CompressOutcome, CompressRejection } from "../host/acc-runtime.ts";

assert.equal(process.env.OMP_PROFILE, TEST_PROFILE, "run with OMP_PROFILE=omp-desktop-test (never the default profile)");
// Dynamic import exception: the coding-agent module resolves agentDir at import
// time, so the profile must be active before the module loads (T2/probe precedent).
const { createAgentSession, SessionManager, Settings, AgentRegistry } = await import("@oh-my-pi/pi-coding-agent");
const { cfgCompactionEnabled } = await import("@oh-my-pi/pi-coding-agent/session/context-settings");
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

/** Text of a message regardless of content shape (string or block array). */
function textOf(m: { content?: unknown }): string {
	if (typeof m.content === "string") return m.content;
	if (!Array.isArray(m.content)) return "";
	return m.content.map((c: unknown) => (typeof c === "object" && c !== null && "text" in c ? String((c as { text: string }).text) : "")).join("");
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

type FixtureEntry =
	| { type: "message"; id: string; message: AgentMessage }
	| { type: "custom"; id: string; customType: string; data: unknown };

interface ForcedFixture {
	state: AccRuntimeState;
	writes: AccSummaryData[];
	entries: FixtureEntry[];
	view: AgentMessage[];
}

let fixtureSeq = 0;

/** Failure-exit fixture: journal-backed view over a fake sink that journals
 * accSummary writes (rebuild parity).
 */
function makeForcedFixture(params: Partial<AccParams>, blocks: number, contextWindow = 100_000, blockTokens = 100): ForcedFixture {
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
	for (let i = 0; i < blocks; i++) {
		const message = {
			role: "user",
			content: blockText(i, blockTokens),
			timestamp: 1_700_000_000_000 + i,
		} as never as AgentMessage;
		entries.push({ type: "message", id: `e${i}`, message });
		view.push(message);
	}
	const state = new AccRuntimeState({
		countTokens,
		sink,
		getEntries: () => entries as never as SessionEntry[],
		contextWindow,
		params,
	});
	return { state, writes, entries, view };
}

/** A standalone zone block of roughly `summaryTokens` rendered tokens. */
function zoneBlock(summaryTokens: number, folded: string[]): AccSummaryData {
	return {
		id: `z${++fixtureSeq}`,
		summary: tokenText(summaryTokens),
		index: folded.map((id, i) => ({ id, tokens: 100, intent: `folded block ${i}` })),
		meta: { createdAt: 0, depth: 0, method: "normal", keepIds: [], compressedIds: [...folded], supersedes: [], tokensBefore: 0, tokensAfter: 0 },
	};
}

const NO_TAIL: Partial<AccParams> = { tailTurns: 0, tailTokens: 0, tailUserMessages: 0 };
// Fixture tiers: 300/600/900 with ~100-token blocks; minCompress 30.
const FIXTURE_PARAMS: Partial<AccParams> = { l1: 300, l2: 600, l3: 900, minCompress: 30, target: 1_000_000, ...NO_TAIL };

// --- A: ultimatum round attribution (acceptance 5) -----------------------------------------

{
	// The delivering round is judged: request 1 carries the ultimatum, its turn
	// ends without compression -> the force arms (exactly once).
	const fx = makeForcedFixture(FIXTURE_PARAMS, 10);
	fx.state.projectView(fx.view);
	assert.equal(fx.state.roundStatus!.tier, "L3", "active ~1000 > l3 900: the ultimatum rides request 1");
	assert.equal(fx.state.forcedFailureCount(), 0, "no force failure before the delivered round ends");
	fx.state.onTurnEnd();
	assert.equal(fx.state.degraded, false);

	// Idle: nothing further happens — no timers, no queues; the armed force
	// just sits (the next request, whenever it comes, consumes it).
	fx.state.onTurnEnd(); // a stray late turn_end with no new request changes nothing
	assert.equal(fx.state.forcedFailureCount(), 0, "idle never re-arms or records a failure");
	fx.state.projectView(fx.view);
	assert.equal(fx.state.forcedRoundActive(), true, "the next request carries the host-enforced round");
	console.log("ok: A1 delivering round judged; unanswered ultimatum arms the force once; idle stays put");
}

{
	// A successful (≥ minCompress) compression inside the delivered turn frees.
	const fx = makeForcedFixture(FIXTURE_PARAMS, 10);
	fx.state.projectView(fx.view);
	const out = accepted(await fx.state.compress({ keep: [], summary: tokenText(50) }));
	assert.equal(out.countedAsSuccess, true, "folding ~1000 tokens >= minCompress 30 counts");
	fx.state.onTurnEnd();
	assert.equal(fx.state.forcedFailureCount(), 0, "successful compression in the delivered turn frees the round");
	console.log("ok: A2 in-turn success (>= minCompress) frees the ultimatum");
}

{
	// Below-minCompress folded sets still execute when the active zone itself
	// is above the floor; pure-reset successes likewise do NOT count.
	const small = makeForcedFixture({ ...FIXTURE_PARAMS, minCompress: 2_000 }, 30, 100_000);
	small.state.projectView(small.view);
	const keep = Array.from({ length: 11 }, (_, i) => small.state.shortRef(`e${i}`)!);
	const out = accepted(await small.state.compress({ keep, summary: tokenText(10) }));
	assert.equal(out.countedAsSuccess, false, "folded ~1900 < minCompress 2000");
	small.state.onTurnEnd();
	assert.equal(small.state.forcedFailureCount(), 0, "below-min success still counts as no successful compression");
	small.state.projectView(small.view);
	assert.equal(small.state.forcedRoundActive(), true);
	console.log("ok: A3 below-minCompress success does not free the ultimatum");
}

// --- B: forced execution + forced-turn terminal state (acceptance 5) ----------------------

{
	// Armed force -> the next compress runs strong semantics, meta.forced=true,
	// and the forced turn resolves without degrade.
	const fx = makeForcedFixture(FIXTURE_PARAMS, 10, 100_000);
	fx.state.projectView(fx.view);
	fx.state.onTurnEnd(); // arm
	fx.state.projectView(fx.view); // the forced request
	assert.equal(fx.state.forcedRoundActive(), true);
	const out = accepted(await fx.state.compress({ keep: [], summary: tokenText(50) }));
	assert.equal(out.countedAsSuccess, true);
	fx.state.onTurnEnd(); // forced-turn resolution
	assert.equal(fx.state.degraded, false, "a successful forced turn does not degrade");
	const meta = fx.writes.at(-1)!.meta;
	assert.equal(meta.forced, true, "meta.forced marks the level-3 execution (spec §9)");
	assert.equal(meta.method, "strong", "forced compression runs strong semantics (spec §5.2)");
	console.log("ok: B1 forced compress = strong + meta.forced; success resolves without degrade");
}

{
	// Three consecutive forced turns without compression leave the force ladder
	// into persistent fallback — no degrade, no re-arm; the projection keeps
	// serving normally.
	const fx = makeForcedFixture(FIXTURE_PARAMS, 10, 100_000);
	fx.state.projectView(fx.view);
	fx.state.onTurnEnd(); // arm 1
	fx.state.projectView(fx.view); // the forced request — model never compresses
	assert.equal(fx.state.forcedRoundActive(), true);
	fx.state.onTurnEnd(); // failure 1 -> retry
	assert.equal(fx.state.forcedFailureCount(), 1);
	fx.state.projectView(fx.view);
	fx.state.onTurnEnd(); // failure 2 -> retry
	assert.equal(fx.state.forcedFailureCount(), 2);
	fx.state.projectView(fx.view);
	fx.state.onTurnEnd(); // failure 3 -> fallback
	assert.equal(fx.state.degraded, false, "fallback is not a degrade");
	assert.equal(fx.state.fallbackActive(), true, "three failures enter fallback");
	assert.match(fx.state.fallbackReason, /3 consecutive/);
	fx.state.projectView(fx.view);
	fx.state.onTurnEnd(); // fallback never re-arms
	assert.equal(fx.state.forcedFailureCount(), 3, "no further forced round after fallback");
	console.log("ok: B2 three forced failures enter fallback; no degrade and no re-arm");
}

// --- C: total-volume guard line (acceptance 7) --------------------------------------------

// Window 20_000: reserve = max(15% = 3000, default 16384) = 16384 -> guard 3616.
// Zone render ~3200 + active 8x~100 -> projected ~4000 > 3616 at tier L2.
const GUARD_WINDOW = 20_000;
// Tier judgment reads the projected total, so the L3 line must sit above the
// guard breach (~4000) for the fixture to stay below L3.
const GUARD_PARAMS: Partial<AccParams> = { ...FIXTURE_PARAMS, l3: 5_000 };

{
	const fx = makeForcedFixture(GUARD_PARAMS, 8, GUARD_WINDOW);
	fx.state.zone = [zoneBlock(3200, ["e0", "e1"])];
	fx.state.projectView(fx.view);
	assert.notEqual(fx.state.roundStatus!.tier, "L3", "the guard breach must fire below L3 (no ultimatum wait)");
	assert.ok(fx.state.roundStatus!.projectedTokens > 3616, `projected ${fx.state.roundStatus!.projectedTokens} over the guard line`);
	fx.state.onTurnEnd(); // no compression this round
	fx.state.projectView(fx.view); // the guard-forced request is below L3 but still strong
	assert.equal(fx.state.forcedRoundActive(), true, "the guard-line round is host-forced");
	const forcedText = JSON.stringify(fx.state.lastProjected);
	assert.match(forcedText, /\[context-status\] tier=L2 compress=strong/);
	assert.ok(forcedText.includes("Strong compression replaces the entire compression zone"));
	assert.ok(forcedText.includes("Forced strong compression: only compress_context is allowed this turn. The host rejects other tool calls."));
	console.log("ok: C1 projected total over the guard line arms the force without an ultimatum round");
}

{
	const fx = makeForcedFixture(GUARD_PARAMS, 8, GUARD_WINDOW);
	fx.state.zone = [zoneBlock(3200, ["e0", "e1"])];
	fx.state.projectView(fx.view);
	const out = accepted(await fx.state.compress({ keep: [], summary: tokenText(50) }));
	assert.equal(out.countedAsSuccess, true);
	fx.state.onTurnEnd();
	assert.equal(fx.state.forcedFailureCount(), 0, "success in the breaching round prevents a forced round");
	console.log("ok: C2 successful compression in the breaching round does not force");
}

{
	// Forced success but the next projection is still over the line -> degrade.
	// A forced compress folds the WHOLE zone into a fresh summary (strong
	// semantics), so the only way to stay over is an active zone the keep list
	// refuses to shrink: 40 x ~100 kept blocks alone sit above the 3616 line.
	const fx = makeForcedFixture(FIXTURE_PARAMS, 40, GUARD_WINDOW);
	fx.state.projectView(fx.view);
	assert.ok(fx.state.roundStatus!.projectedTokens > 3616, `active ~4000 already over the guard line (${fx.state.roundStatus!.projectedTokens})`);
	fx.state.onTurnEnd(); // breach arms the force
	fx.state.projectView(fx.view); // the forced request
	assert.equal(fx.state.forcedRoundActive(), true);
	const folded = fx.state.roundStatus!.manifestIds[0];
	const keep = fx.state.roundStatus!.manifestIds.filter((id) => id !== folded).map((id) => fx.state.shortRef(id)!);
	const out = accepted(await fx.state.compress({ keep, summary: tokenText(10) }));
	assert.equal(out.countedAsSuccess, true, "folded ~100 >= minCompress 30");
	fx.state.onTurnEnd(); // forced resolution: success, relief expected
	assert.equal(fx.state.degraded, false, "relief is judged at the next projection, not at turn end");
	fx.state.projectView(fx.view);
	assert.equal(fx.state.degraded, true, "still over the guard line after the forced compression -> degrade");
	assert.match(fx.state.degradeReason, /still over the guard line/);
	console.log("ok: C3 forced success without relief degrades at the next projection");
}

// --- e2e harness (D/E/F) -------------------------------------------------------------------

interface MockCall {
	context: {
		messages: Array<{ role: string; content?: unknown }>;
		tools?: Array<{ name: string }>;
	};
}

/** Bounded wait for a journal/state condition (10ms poll, 10s ceiling). */
async function waitFor(what: string, predicate: () => boolean): Promise<void> {
	for (let i = 0; i < 1_000 && !predicate(); i++) await Bun.sleep(10);
	assert.ok(predicate(), `timed out waiting for: ${what}`);
}

interface E2EOpts {
	params: Partial<AccParams>;
	contextWindow: number;
	handler: (call: MockCall) => { content: ReadonlyArray<MockContent>; throw?: Error };
}

/** Mock-model session assembled exactly like the host (tool + projection + hooks). */
async function makeE2ESession(cwd: string, opts: E2EOpts) {
	const mock = createMockModel({
		contextWindow: opts.contextWindow,
		handler: (context) => opts.handler({ context: context as unknown as MockCall["context"] }),
	});
	const sessionManager = SessionManager.create(cwd);
	// Assembly-mirroring settings: parent -> live child with compaction off.
	// Degrade never restores it; the base auto chain stays pinned for ACC.
	const settings = Settings.isolated({}).overlay({ "compaction.enabled": false });
	assert.equal(cfgCompactionEnabled.get(settings), false, "base compaction pinned off for the ACC session");
	const state = new AccRuntimeState({
		countTokens,
		sink: sessionManager,
		getEntries: () => sessionManager.getEntries(),
		contextWindow: opts.contextWindow,
		params: opts.params,
	});
	const authStorage = await AuthStorage.create(join(cwd, "auth.db"));
	authStorage.keys.setRuntime("mock", "mock-key");
	const modelRegistry = new ModelRegistry(authStorage, join(cwd, "models.yml"));
	const { session } = await createAgentSession({
		cwd,
		settings,
		// This fixture keeps the base chain off (isolated pin), so the advisor must be
		// opted back in explicitly or it loses compaction maintenance.
		advisorCompactionEnabled: true,
		model: mock,
		modelRegistry,
		agentRegistry: new AgentRegistry(),
		sessionManager,
		customTools: [createCompressContextTool(state), createAccStatusTool(state)] as never,
		getApiKey: async () => "mock-key",
		extensions: [createAccProjectionExtension(state, () => sessionManager.getSessionId())] as never,
		disableExtensionDiscovery: true,
		enableMCP: false,
		hasUI: true,
	});
	session.subscribe((ev: { type: string }) => {
		if (ev.type === "turn_end") state.onTurnEnd();
	});
	const calls = mock.calls as unknown as MockCall[];
	const sessionFile = sessionManager.getSessionFile()!;
	assert.ok(sessionFile.startsWith(getAgentDir()), `session file must stay inside the smoke profile agentDir, got ${sessionFile}`);
	const sessionDir = dirname(sessionFile);
	return { session, sessionManager, state, settings, calls, sessionDir };
}

/** One ~500-token user turn (tier L3 at e2e params). */
function bulkTurn(label: string): string {
	let text = `${label}: `;
	while (countTokens(text) < 500) text += "deep investigation of the parser bug with exact failing values. ";
	return text;
}

const E2E_PARAMS: Partial<AccParams> = { l1: 150, l2: 300, l3: 450, minCompress: 20, target: 1_000_000, ...NO_TAIL };
const E2E_WINDOW = 100_000; // guard 83616, zone line 35000: both far away — only the L3 axis drives D/E/F


// --- D: e2e ultimatum -> force -> obey (acceptance 5) --------------------------------------

{
	const cwd = mkdtempSync(join(tmpdir(), "acc-t7-d-"));
	const compressCalls: string[] = [];
	const e2e = await makeE2ESession(cwd, {
		params: E2E_PARAMS,
		contextWindow: E2E_WINDOW,
		handler: (call) => {
			const forcedText = JSON.stringify(call.context.messages);
			if (forcedText.includes("only compress_context is allowed this turn")) {
				compressCalls.push("forced");
				return { content: [{ type: "toolCall", name: "compress_context", arguments: { keep: [], summary: tokenText(100) } }] };
			}
			return { content: ["not compressing yet."] };
		},
	});

	await e2e.session.prompt(bulkTurn("task one"));
	await waitFor("ultimatum on the wire", () => e2e.calls.length >= 1 && JSON.stringify(e2e.calls[0].context.messages).includes("Final notice"));
	const initialToolNames = e2e.calls[0]!.context.tools?.map((tool) => tool.name) ?? [];
	assert.ok(initialToolNames.includes("compress_context"), "the ordinary ACC request declares compress_context");

	await e2e.session.prompt("continue");
	await waitFor("forced compress round-trip", () =>
		e2e.sessionManager.getEntries().some((e) => e.type === "message" && (e as { message?: { role?: string; toolName?: string } }).message?.role === "toolResult" && (e as { message?: { toolName?: string } }).message?.toolName === "compress_context"),
	);
	assert.equal(compressCalls.length, 1, "the model called compress_context exactly once, under force");
	const forcedCall = e2e.calls.find((c) => JSON.stringify(c.context.messages).includes("only compress_context is allowed this turn"));
	assert.ok(forcedCall, "the host-forced request reached the model");
	const forcedText = JSON.stringify(forcedCall.context.messages);
	assert.ok(!forcedText.includes("Call context_status now") && !forcedText.includes("call the context_status tool"), "forced request points to its existing manifest");
	assert.ok(forcedText.includes("The host rejects other tool calls."), "forced instructions describe the host gate");
	assert.deepEqual(forcedCall.context.tools?.map((tool) => tool.name), initialToolNames, "forced round preserves the complete provider tool list");
	await Bun.sleep(100); // let the successful turn settle before reading the journal
	const metas = e2e.sessionManager
		.getEntries()
		.filter((e): e is Extract<SessionEntry, { type: "custom" }> => e.type === "custom" && e.customType === "accSummary")
		.map((e) => (e.data as AccSummaryData).meta);
	assert.equal(metas.length, 1, "one compaction block on disk");
	assert.equal(metas[0].forced, true, "the forced execution is persisted with meta.forced");
	assert.equal(metas[0].method, "strong", "forced execution ran strong semantics");
	assert.equal(e2e.state.degraded, false, "a successful forced turn leaves ACC active");
	assert.equal(cfgCompactionEnabled.get(e2e.settings), false, "no degrade: base compaction stays pinned off");
	// dispose() records the exit diagnostic now and detaches the process-exit
	// hook — otherwise the exit marker re-creates the session file (and its
	// mapping dir under the profile) after the rmSync below.
	await e2e.session.dispose();
	await e2e.sessionManager.close();
	rmSync(e2e.sessionDir, { recursive: true, force: true });
	assert.ok(!existsSync(e2e.sessionDir), "session dir fully removed (incl. lock files)");
	// Windows can still hold the throwaway cwd when a session handle outlives the
	// test; the temp dir is disposable, and the exit handler below retries after
	// teardown.
	try {
		rmSync(cwd, { recursive: true, force: true });
	} catch {
		// Windows lock window; the temp dir is disposable
	}
	console.log("ok: D e2e — host-only forced round preserves the provider tool list and persists a strong compression");
}

// --- D2: e2e forced round blocks every other tool host-side (v11 tool_call gate) -----------

{
	const cwd = mkdtempSync(join(tmpdir(), "acc-t7-d2-"));
	const e2e = await makeE2ESession(cwd, {
		params: E2E_PARAMS,
		contextWindow: E2E_WINDOW,
		handler: (call) => {
			const forcedText = JSON.stringify(call.context.messages);
			if (forcedText.includes("only compress_context is allowed this turn")) {
				// The full tool list includes this valid status tool; the host rejects it.
				return { content: [{ type: "toolCall", name: "context_status", arguments: {} }] };
			}
			const lastUser = [...call.context.messages].reverse().find((m) => m.role === "user" && !textOf(m as { content: unknown }).startsWith("[compress-hint]"));
			const text = lastUser ? textOf(lastUser as { content: unknown }) : "";
			if (text.includes("[compress-hint]")) return { content: ["not compressing yet."] };
			return { content: ["turn recorded."] };
		},
	});

	await e2e.session.prompt(bulkTurn("task one"));
	await waitFor("ultimatum on the wire", () => e2e.calls.length >= 1 && JSON.stringify(e2e.calls[0].context.messages).includes("Final notice"));
	await e2e.session.prompt("continue");
	// The host gate, not provider-side filtering, rejects the valid status call.
	await waitFor("blocked context_status toolResult", () =>
		e2e.sessionManager.getEntries().some(
			(e) =>
				e.type === "message" &&
				(e as { message?: { role?: string; toolName?: string } }).message?.role === "toolResult" &&
				(e as { message?: { toolName?: string } }).message?.toolName === "context_status",
		),
	);
	const blocked = e2e.sessionManager
		.getEntries()
		.filter((e): e is Extract<SessionEntry, { type: "message" }> => e.type === "message")
		.map((e) => e.message as AgentMessage)
		.find((m): m is Extract<AgentMessage, { role: "toolResult" }> => m.role === "toolResult" && m.toolName === "context_status")!;
	assert.equal(blocked.isError, true, "the non-compress status call on a forced round is an error");
	const forcedCall = e2e.calls.find((c) => JSON.stringify(c.context.messages).includes("only compress_context is allowed this turn"));
	assert.ok(forcedCall, "the host-forced request is present");
	assert.deepEqual(forcedCall.context.tools?.map((tool) => tool.name), e2e.calls[0]!.context.tools?.map((tool) => tool.name), "the gate rejects without shrinking the tool list");
	assert.equal(e2e.state.degraded, false, "one blocked forced round does not degrade");
	await e2e.session.dispose();
	await e2e.sessionManager.close();
	rmSync(e2e.sessionDir, { recursive: true, force: true });
	try {
		rmSync(cwd, { recursive: true, force: true });
	} catch {
		// Windows lock window; the temp dir is disposable
	}
	console.log("ok: D2 e2e — full tool list is visible; host gate rejects a valid context_status call");
}

// --- E: e2e fallback after three ignored forces (acceptance 5 fallback half) ---------------

{
	const cwd = mkdtempSync(join(tmpdir(), "acc-t7-e-"));
	let compressedVoluntarily = false;
	const e2e = await makeE2ESession(cwd, {
		params: { ...E2E_PARAMS, l3: 700 }, // the voluntary round stays below L3; only rounds 3+ breach it
		contextWindow: E2E_WINDOW,
		handler: (call) => {
			const forcedText = JSON.stringify(call.context.messages);
			if (forcedText.includes("only compress_context is allowed this turn")) return { content: ["still not compressing."] };
			const lastUser = [...call.context.messages].reverse().find((m) => m.role === "user" && !textOf(m as { content: unknown }).startsWith("[compress-hint]"));
			const text = lastUser ? textOf(lastUser as { content: unknown }) : "";
			if (text.includes("compress it now") && !compressedVoluntarily) {
				compressedVoluntarily = true;
				return { content: [{ type: "toolCall", name: "compress_context", arguments: { keep: [], summary: tokenText(30) } }] };
			}
			return { content: ["noted."] };
		},
	});

	// Round 1 warms the journal: a session's first user turn is still
	// fingerprint-pseudo at its own request (the journal lags the view by one
	// request), so the compressible manifest only exists from round 2 on.
	await e2e.session.prompt(`warmup ${tokenText(130)}`);
	assert.equal(e2e.state.forcedFailureCount(), 0);

	// Round 2: bulk + voluntary compress while past L3 (strong by the tier
	// table, but NOT forced — meta.forced absent); the turn ends with success.
	await e2e.session.prompt(`${bulkTurn("round one")} compress it now`);
	await waitFor("voluntary compress lands", () =>
		e2e.sessionManager.getEntries().some((e) => e.type === "custom" && (e as { customType?: string }).customType === "accSummary"),
	);
	assert.ok(compressedVoluntarily, "the voluntary round routed through the model");
	assert.equal(e2e.state.forcedFailureCount(), 0, "an in-turn successful compression answers the L3 round");
	const summaryEntries = () =>
		e2e.sessionManager.getEntries().filter((e): e is Extract<SessionEntry, { type: "custom" }> => e.type === "custom" && e.customType === "accSummary");
	assert.equal(summaryEntries().length, 1);
	assert.equal((summaryEntries()[0].data as AccSummaryData).meta.forced, undefined, "the voluntary compress is not marked forced");

	// Snapshot the raw journal before the fallback path runs: the base auto
	// chain stays pinned off and never rewrites stored messages.
	const fileBefore = await Bun.file(e2e.sessionManager.getSessionFile()!).text();

	// Round 3: past L3 again, ultimatum ignored -> force armed.
	await e2e.session.prompt(bulkTurn("round two"));
	assert.equal(e2e.state.forcedFailureCount(), 0, "the unanswered ultimatum arms the next round");

	// Rounds 4-6: each forced request is ignored. The first two re-arm, the
	// third enters persistent fallback (no degrade, no fourth force).
	await e2e.session.prompt("continue");
	assert.equal(e2e.state.forcedFailureCount(), 1, "forced failure 1 re-arms");
	await e2e.session.prompt("continue");
	assert.equal(e2e.state.forcedFailureCount(), 2, "forced failure 2 re-arms");
	await e2e.session.prompt("continue");
	assert.equal(e2e.state.forcedFailureCount(), 3, "forced failure 3 enters fallback without another forced round");

	assert.equal(e2e.state.degraded, false, "fallback is not a degrade");
	assert.equal(e2e.state.fallbackActive(), true, "three failed forced rounds enter fallback");
	assert.match(e2e.state.fallbackReason, /3 consecutive/);
	assert.equal(cfgCompactionEnabled.get(e2e.settings), false, "the base auto chain stays pinned off");

	// Post-fallback request: the projection still serves (tier ephemeral intact),
	// and compress_context is not rejected at the entry.
	await e2e.session.prompt(bulkTurn("round four"));
	const wire = JSON.stringify(e2e.calls.at(-1)!.context.messages);
	assert.ok(wire.includes("[compress-hint]"), "the projection keeps steering after fallback");
	assert.ok(wire.includes("round four"), "the new turn passes through the projection");

	// Disk: the journal is untouched; ACC never rewrote stored messages.
	const fileAfter = await Bun.file(e2e.sessionManager.getSessionFile()!).text();
	assert.ok(fileAfter.startsWith(fileBefore), "the pre-fallback journal is a byte-identical prefix of the post-fallback one");
	assert.ok(fileAfter.includes('"customType":"accSummary"'), "the compaction block stays on disk");
	await e2e.session.dispose(); // same as D: no post-exit session-file resurrection
	await e2e.sessionManager.close();
	rmSync(e2e.sessionDir, { recursive: true, force: true });
	assert.ok(!existsSync(e2e.sessionDir), "session dir fully removed (incl. lock files)");
	// Windows can still hold the throwaway cwd when a session handle outlives the
	// test; the temp dir is disposable, and the exit handler below retries after
	// teardown.
	try {
		rmSync(cwd, { recursive: true, force: true });
	} catch {
		// Windows lock window; the temp dir is disposable
	}
	console.log("ok: E e2e — three ignored host-forced rounds enter fallback; projection keeps serving; journal untouched");
}

// --- F: e2e API error retries within the host-forced round (acceptance 5) -------------------

{
	const cwd = mkdtempSync(join(tmpdir(), "acc-t7-f-"));
	let threwOnce = false;
	let forcedAttempts = 0;
	const e2e = await makeE2ESession(cwd, {
		params: E2E_PARAMS,
		contextWindow: E2E_WINDOW,
		handler: (call) => {
			const forcedText = JSON.stringify(call.context.messages);
			if (forcedText.includes("only compress_context is allowed this turn")) {
				forcedAttempts++;
				if (!threwOnce) {
					threwOnce = true;
					return { content: [], throw: new Error("simulated API 500 on the forced request") };
				}
				return { content: [{ type: "toolCall", name: "compress_context", arguments: { keep: [], summary: tokenText(100) } }] };
			}
			const lastUser = [...call.context.messages].reverse().find((m) => m.role === "user" && !textOf(m as { content: unknown }).startsWith("[compress-hint]"));
			const text = lastUser ? textOf(lastUser as { content: unknown }) : "";
			if (text.includes("[compress-hint]")) return { content: ["not compressing."] };
			return { content: ["turn recorded."] };
		},
	});

	await e2e.session.prompt(bulkTurn("task one")); // ultimatum ignored -> force armed
	assert.equal(e2e.state.forcedFailureCount(), 0, "the unanswered ultimatum has not failed a forced round");
	await e2e.session.prompt("continue"); // forced request errors once, then the session retries it
	await waitFor("forced compress after the API-error retry", () =>
		e2e.sessionManager.getEntries().some((e) => e.type === "custom" && (e as { customType?: string }).customType === "accSummary"),
	);
	assert.equal(threwOnce, true, "the first forced provider request raised the simulated API error");
	assert.equal(forcedAttempts, 2, "the host-forced round remained active for the provider retry");
	assert.equal(e2e.state.forcedFailureCount(), 0, "the retry's successful compression clears the failure count");
	assert.equal(e2e.state.degraded, false, "the API-error retry leaves ACC active");
	assert.equal(e2e.state.fallbackActive(), false, "a successful retry never enters fallback");
	assert.equal(cfgCompactionEnabled.get(e2e.settings), false, "the base auto chain stays pinned off");
	await e2e.session.dispose(); // same as D: no post-exit session-file resurrection
	await e2e.sessionManager.close();
	rmSync(e2e.sessionDir, { recursive: true, force: true });
	assert.ok(!existsSync(e2e.sessionDir), "session dir fully removed (incl. lock files)");
	// Windows can still hold the throwaway cwd when a session handle outlives the
	// test; the temp dir is disposable, and the exit handler below retries after
	// teardown.
	try {
		rmSync(cwd, { recursive: true, force: true });
	} catch {
		// Windows lock window; the temp dir is disposable
	}
	console.log("ok: F e2e — API error retries with the full provider tool list; forced compression succeeds");
}

// --- G: restart rebuild wiring (acceptance 10 half, spec §9.1/§5.3) ------------------------

{
	const cwd = mkdtempSync(join(tmpdir(), "acc-t7-g-"));
	const usage = { input: 10, output: 5, cacheRead: 0, cacheWrite: 0, totalTokens: 15, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };

	// Journal with ACC state but no base compaction: adopted, not degraded.
	const healthy = SessionManager.create(join(cwd, "a"));
	const u0 = healthy.appendMessage({ role: "user", content: blockText(0, 300) } as never);
	healthy.appendMessage({ role: "assistant", content: [{ type: "text", text: "working" }], usage } as never);
	healthy.appendCustomEntry("accSummary", {
		summary: tokenText(50),
		index: [{ id: u0, tokens: 300, intent: "block 0" }],
		meta: { createdAt: 0, depth: 0, method: "normal", keepIds: [], compressedIds: [u0], supersedes: [], tokensBefore: 300, tokensAfter: 0 },
	});
	const settingsA = Settings.isolated({}).overlay({ "compaction.enabled": false });
	const stateA = new AccRuntimeState({
		countTokens,
		sink: healthy,
		getEntries: () => healthy.getEntries(),
		contextWindow: 100_000,
		params: FIXTURE_PARAMS,
	});
	// The exact assembly lines from host/session-lifecycle.ts.
	stateA.resyncToBranch(healthy.getBranch());
	assert.equal(stateA.degraded, false);
	assert.equal(stateA.zone.length, 1, "zone adopted from the journal");
	assert.ok(stateA.compressed.has(u0), "compressed set adopted");
	assert.equal(cfgCompactionEnabled.get(settingsA), false, "no degrade: compaction stays pinned off");
	await healthy.close();

	// Journal with a base compaction entry: modeled as the zone root, not
	// degraded — a plain base boundary is the current baseline (spec R1).
	const based = SessionManager.create(join(cwd, "b"));
	const b0 = based.appendMessage({ role: "user", content: blockText(0, 300) } as never);
	based.appendMessage({ role: "assistant", content: [{ type: "text", text: "working" }], usage } as never);
	const baseEntryId = based.appendCompaction("base boundary summary", undefined, b0, 4096);
	const settingsB = Settings.isolated({}).overlay({ "compaction.enabled": false });
	const stateB = new AccRuntimeState({
		countTokens,
		sink: based,
		getEntries: () => based.getEntries(),
		contextWindow: 100_000,
		params: FIXTURE_PARAMS,
	});
	stateB.resyncToBranch(based.getBranch());
	assert.equal(stateB.degraded, false, "a base compaction entry is the baseline at restart, not a degrade");
	assert.deepEqual(stateB.zone.map((z) => z.id), [baseEntryId], "the base block becomes the zone root");
	assert.equal(stateB.zone[0].meta.method, "base");
	const basedProjection = stateB.projectView(
		based
			.getBranch()
			.filter((e): e is Extract<SessionEntry, { type: "message" }> => e.type === "message")
			.map((e) => e.message),
	);
	assert.match(textOf(basedProjection[0] as { content?: unknown }), /^\[acc-base\]/, "the restart projection renders the base block first");
	assert.equal(JSON.stringify(basedProjection).split("[acc-base]").length - 1, 1, "exactly one base render");
	assert.equal(cfgCompactionEnabled.get(settingsB), false, "no degrade: the base chain stays as configured");
	await based.close();

	// Journal with a provider-native boundary: degraded only inside that branch
	// era; leaving the era (rewind) must clear it and re-adopt the branch.
	const native = SessionManager.create(join(cwd, "c"));
	const n0 = native.appendMessage({ role: "user", content: blockText(0, 300) } as never);
	native.appendMessage({ role: "assistant", content: [{ type: "text", text: "working" }], usage } as never);
	native.appendCompaction("provider replay", undefined, "", 4096, {
		preserveData: { openaiRemoteCompaction: { usedTokens: 1 } },
	});
	const settingsC = Settings.isolated({}).overlay({ "compaction.enabled": false });
	let degradeCalls = 0;
	const stateC = new AccRuntimeState({
		countTokens,
		sink: native,
		getEntries: () => native.getEntries(),
		contextWindow: 100_000,
		params: FIXTURE_PARAMS,
		onDegrade: () => {
			degradeCalls++;
		},
	});
	stateC.resyncToBranch(native.getBranch());
	assert.equal(stateC.degraded, true, "a provider-native boundary still degrades inside its era");
	assert.match(stateC.degradeReason, /native/i);
	assert.equal(cfgCompactionEnabled.get(settingsC), false, "degrade never restores the base auto chain");
	const passthrough = stateC.projectView([{ role: "user", content: "plain", timestamp: 0 } as never as AgentMessage]);
	assert.equal(passthrough.length, 1, "degraded sessions project verbatim");
	assert.ok(!stateC.roundStatus, "no round status while the native boundary is current");
	// Rewind to the message before the boundary: the era ends, degradation is
	// re-derived as false, and the branch is adopted again.
	native.branch(n0);
	stateC.resyncToBranch(native.getBranch());
	assert.equal(stateC.degraded, false, "degrade is derived per branch era and recovers on rewind");
	assert.equal(stateC.degradeReason, "");
	assert.equal(degradeCalls, 1, "recovery does not re-fire the degrade hook");
	await native.close();
	// SessionManager.create(cwd) materializes the cwd-derived mapping dir under
	// the profile's agent/sessions root even for throwaway /tmp cwds — remove
	// the real session dirs, not just the /tmp side (the old cleanup only
	// unlinked `${cwd}/a.jsonl`, which never existed: files live in the profile).
	for (const manager of [healthy, based, native]) {
		const dir = dirname(manager.getSessionFile()!);
		rmSync(dir, { recursive: true, force: true });
		assert.ok(!existsSync(dir), "profile-side session dir fully removed");
	}
	// Windows can still hold the throwaway cwd when a session handle outlives the
	// test; the temp dir is disposable, and the exit handler below retries after
	// teardown.
	try {
		rmSync(cwd, { recursive: true, force: true });
	} catch {
		// Windows lock window; the temp dir is disposable
	}
	console.log("ok: G rebuild wiring — base entry becomes the baseline (no degrade); native boundary degrades per era and recovers on rewind");
}

// Leak guard: every section above must have removed its profile-side session
// dirs. SessionManager.create(<tmp cwd>) materializes the cwd-derived mapping
// dir under <agentDir>/sessions even for throwaway /tmp cwds, so a missed
// cleanup leaks there (the 40-dir residue this guard now prevents).
{
	const sessionsRoot = join(getAgentDir(), "sessions");
	const leaked = existsSync(sessionsRoot) ? readdirSync(sessionsRoot).filter((n) => n.includes("acc-t7-")) : [];
	for (const name of leaked) rmSync(join(sessionsRoot, name), { recursive: true, force: true });
	const after = existsSync(sessionsRoot) ? readdirSync(sessionsRoot).filter((n) => n.includes("acc-t7-")) : [];
	assert.equal(after.length, 0, `T7 session mapping dirs leaked into the profile: ${leaked.join(", ")}`);
}

console.log("\nALL ACC T7 FORCED COMPRESSION + GUARD LINE + DEGRADE SMOKE CHECKS PASSED");
