// context_status tool + the v10 model-facing status text (spec §6 v10, §7).
//
// v10 moves the round manifest from the ephemeral (push) into this tool
// (pull): the no-tier range injects NOTHING (stable prefix, compression
// timing fully the model's), and every active tier injects only a one-line
// status row pointing here. The tool returns the dashboard — tier, allowed
// compress method, zone totals, the standing instruction (tier text +
// pending-strong note), and the current round's manifest with short refs —
// and every call re-snapshots the round: the returned manifest is THE scope
// for the next compress_context (keep ids must come from the latest return;
// one successful compress consumes it). The return size is ACC's own call:
// the manifest is cut whole-line under the round budget, and the tool hands
// the base tool-result spill stage a byte budget so it never head/tails the
// list in the middle (its escape hatch is staying under the threshold).
import { type } from "@oh-my-pi/omptype";
import type { AssistantMessage, ToolResultMessage, UserMessage } from "@oh-my-pi/pi-ai";
import type { AccParams } from "./acc-plan.ts";

/** Round-status fields the renders read (AccRoundStatus structurally satisfies this). */
export interface AccRoundStatusFields {
	tier: "none" | "L1" | "L2" | "L3";
	method: "normal" | "strong";
	pendingStrong: boolean;
	zoneTokens: number;
	activeTokens: number;
	projectedTokens: number;
	/** Live active-block count (the UI dashboard reads it instead of the token totals). */
	activeBlocks: number;
	/** Estimated turns needed to pay back one compression; rendered only on context_status. */
	breakevenTurns?: number | null;
	manifestText: string;
}

/** Tier instruction lines (spec §5.1/§7; pull-mode wording, deterministic, no wall-clock state). */
const TIER_INSTRUCTIONS: Record<"L1" | "L2" | "L3", (p: AccParams) => string> = {
	L1: () =>
		"Context total is above the activation line (L1). Continue the current step, including its required validation. At the next settled boundary, apply the CLOSED and SAFE checks using the latest context_status manifest. Compress useful settled or redundant history when safe and feasible. Otherwise, continue the current task and reconsider after a relevant state change.",
	L2: (p) =>
		`Context total is large (L2). Prioritize compression at the next settled boundary; do not interrupt the current step or its required validation. Apply the CLOSED and SAFE checks using the latest context_status manifest. Compress a safe subset promptly, keeping only listed bN ids that require verbatim content; keep must be at most ${p.target} tokens.

If the task has only 1–2 final steps left (far fewer than the reported breakeven turns), finish directly instead of compressing. If no safe, feasible submission exists, take only the next bounded action of the current task needed to resolve that blocker, or await the required result, then reassess. If neither is possible, report the concrete blocker. Do not start unrelated work, repeatedly poll unchanged status, or repeat an unchanged failed submission. Lack of a new discovery or a unique solution does not justify delay.`,
	L3: () =>
		"Final notice (L3): context usage is critically high. Pause other work at the earliest safe opportunity and complete compression now. The next turn must complete a successful compression, or the host will force one. Use the context_status manifest above and call compress_context now with a full summary of the listed blocks you are not keeping.",
};

/** Pending-strong annotation: uniform across every tier while the zone is over its line (spec §5.2/§7).
 * A derived state only: it rides whatever injection or dashboard the round already produces. */
const PENDING_STRONG_NOTE =
	"Pending strong: the compression zone is over its budget line — the next compression is a strong one. The whole old compression zone folds into a single new summary block, and any information not written into the new summary is lost.";

const FORCED_COMPRESSION_INSTRUCTION =
	"Forced strong compression: only compress_context is allowed this turn. The host rejects other tool calls. Call compress_context now before any other work.";
const STRONG_ZONE_INSTRUCTION =
	"Strong compression replaces the entire compression zone with this summary. Include all still-needed information from every old compression-zone summary, as well as the unkept blocks in the current manifest.";

/** The hint's manifest pointer (§7 v10): the manifest itself lives in context_status, never here —
 * except on L3 / forced requests, where the synthetic context_status return already delivered it. */
const statusPointer = (hasInlineManifest: boolean) =>
	hasInlineManifest
		? "Compression manifest: the context_status return above lists this round's candidate blocks (short ids) — compress from it now."
		: "Compression manifest: call the context_status tool to list this round's candidate blocks (short ids).";
/** The one-line status row shared by the ephemeral and the tool return (tier + method + totals). `marker` separates the two surfaces' provenance. */
function statusRow(rs: AccRoundStatusFields, marker: string, forced = false): string {
	const method = forced ? "strong" : rs.method;
	const be = marker === "[context-status]" && rs.breakevenTurns != null ? ` breakeven≈${rs.breakevenTurns}t` : "";
	return `${marker} tier=${rs.tier} compress=${method} zone=${rs.zoneTokens} tokens active=${rs.activeTokens} tokens projected=${rs.projectedTokens} tokens activeBlocks=${rs.activeBlocks}${be}`;
}

/**
 * The ephemeral status message (spec §7 v10): status row + tier/forced instruction
 * + strong-reset note + pending-strong note + manifest pointer. Rendering stays
 * deterministic for unchanged round state. The [compress-hint] marker belongs
 * only to this ephemeral and must never appear in journaled text.
 */
export function renderEphemeralMessage(rs: AccRoundStatusFields, p: AccParams, forced = false): UserMessage {
	const text = [
		statusRow(rs, "[compress-hint]", forced),
		// No tier instruction at tier none; pendingStrong is rendered as its own
		// note line below and never adds an injection by itself.
		...(forced ? [FORCED_COMPRESSION_INSTRUCTION] : rs.tier === "none" ? [] : [TIER_INSTRUCTIONS[rs.tier](p)]),
		...(forced || rs.method === "strong" ? [STRONG_ZONE_INSTRUCTION] : []),
		...(rs.pendingStrong ? [PENDING_STRONG_NOTE] : []),
		statusPointer(forced || rs.tier === "L3"),
	].join("\n");
	return { role: "user", content: text, synthetic: true, timestamp: 0 };
}

/**
 * The tier milestone message (§7 v10.4): L1..L3 inject once per crossed
 * sub-line. Strong rounds also carry the reset instruction; the manifest stays
 * in context_status. `rs.tier` is always L1/L2/L3 here.
 */
export function renderMilestoneMessage(
	rs: AccRoundStatusFields,
	tier: "L1" | "L2" | "L3",
	milestone: number,
	p: AccParams,
): UserMessage {
	const text = [
		`${statusRow(rs, "[compress-hint]")} milestone=${milestone}/${p.milestoneSteps}`,
		TIER_INSTRUCTIONS[tier](p),
		...(rs.method === "strong" ? [STRONG_ZONE_INSTRUCTION] : []),
		// The note follows the latest round state, never its own injection.
		...(rs.pendingStrong ? [PENDING_STRONG_NOTE] : []),
		statusPointer(tier === "L3"),
	].join("\n");
	return { role: "user", content: text, synthetic: true, timestamp: 0 };
}

/** Deterministic tool round id of the ultimatum's synthetic status pair (spec §6 v10.1): stable per session, never a journal id. */
export const ACC_SYNTHETIC_STATUS_CALL_ID = "acc-synthetic-status";

/**
 * The ultimatum's synthetic status pair (spec §6 v10.1): a FRESH assistant
 * tool_use (never an insert into an existing assistant — thinking-signature
 * and prefix-cache risk, spec §3 projection discipline) answered by its user
 * tool_result carrying the full [context-status] dashboard. A forced request
 * already holds this round's manifest; the host gate permits only compress_context,
 * without changing provider tool choice or filtering the tool list. Never
 * journaled and never a compression candidate: rebuilt every request the
 * injection condition holds, byte-identical while the round state is unchanged.
 * The identity metadata is inert for wire conversion (no thinking blocks, no
 * signatures; stopReason toolUse keeps the call out of the abandoned-turn
 * placeholder pairing).
 */
export function renderSyntheticStatusPair(rs: AccRoundStatusFields, p: AccParams, forced = false): [AssistantMessage, ToolResultMessage] {
	const use: AssistantMessage = {
		role: "assistant",
		content: [{ type: "toolCall", id: ACC_SYNTHETIC_STATUS_CALL_ID, name: "context_status", arguments: {} }],
		api: "anthropic-messages",
		provider: "anthropic",
		model: "acc-synthetic-status",
		stopReason: "toolUse",
		usage: {
			input: 0,
			output: 0,
			cacheRead: 0,
			cacheWrite: 0,
			totalTokens: 0,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
		},
		timestamp: 0,
	};
	const result: ToolResultMessage = {
		role: "toolResult",
		toolCallId: ACC_SYNTHETIC_STATUS_CALL_ID,
		toolName: "context_status",
		content: [{ type: "text", text: renderStatusText(rs, p, forced) }],
		isError: false,
		timestamp: 0,
	};
	return [use, result];
}

/**
 * The context_status tool return (spec §6 v10): the dashboard + the current round
 * manifest with short refs, largest first, exemption trailer included. The
 * [context-status] marker keeps the journaled tool result distinguishable from
 * the never-journaled [compress-hint] ephemeral.
 */
export function renderStatusText(rs: AccRoundStatusFields, p: AccParams, forced = false): string {
	return [
		statusRow(rs, "[context-status]", forced),
		...(forced ? [FORCED_COMPRESSION_INSTRUCTION] : rs.tier === "none" ? [] : [TIER_INSTRUCTIONS[rs.tier](p)]),
		...(forced || rs.method === "strong" ? [STRONG_ZONE_INSTRUCTION] : []),
		...(rs.pendingStrong ? [PENDING_STRONG_NOTE] : []),
		forced || rs.tier === "L3"
			? "Current compression manifest (largest first; bN | tokens | age | intent). compress_context folds exactly the UNKEPT blocks of this list — keep ids must come from it, and one successful compress consumes it. Compress from this list now:"
			: "Current compression manifest (largest first; bN | tokens | age | intent). compress_context folds exactly the UNKEPT blocks of this list — keep ids must come from it, and one successful compress consumes it; call context_status again for the next round:",
		rs.manifestText,
	].join("\n");
}

/** Structural dependency: any runtime exposing status() (AccRuntimeState; no import cycle). */
interface StatusHost {
	status(maxBytes?: number): { ok: true; text: string } | { ok: false; error: string };
}

const ACC_STATUS_DESCRIPTION = `Check the ACC context dashboard and fetch the current compression manifest (context management).

Returns the prompt tier (L1/L2/L3), the compression method allowed this round (normal/strong), active-zone and projected token totals, optional breakeven turns, the standing instruction, and the current round's manifest: every compressible block as a bN short id with its token size, age in turns (Nt), and intent, largest first (blocks cut by the manifest budget are exempt this round and re-listed next round).

Every call returns the latest snapshot and refreshes the round: the manifest it returns is THE compression scope — compress_context keep ids must come from the most recent context_status return, and a successful compress consumes it. Call any time; a good habit is to check after finishing a stage of work and compress what has settled.`;

/** context_status ToolDefinition (registered next to compress_context, spec §6 v10).
 * `spillThresholdBytes` reads the base tool-result spill threshold from the live session
 * settings; the return is kept under it so the base stage never re-truncates the manifest. */
export function createAccStatusTool(state: StatusHost, spillThresholdBytes?: () => number) {
	return {
		name: "context_status",
		label: "Context Status",
		description: ACC_STATUS_DESCRIPTION,
		parameters: type({}),
		loadMode: "essential" as const,
		approval: "write" as const,
		execute: async () => {
			const out = spillThresholdBytes ? state.status(spillThresholdBytes()) : state.status();
			if (!out.ok) return { content: [{ type: "text", text: out.error }], isError: true };
			return { content: [{ type: "text", text: out.text }] };
		},
	};
}
