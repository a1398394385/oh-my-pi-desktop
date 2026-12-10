// ACC short refs + journal facts (spec §3 v10 + §6 v10): the bN registry and
// the view<->entry-id alignment moved out of acc-runtime (host file-size gate).
//
// bN rules (spec §3): every model-facing surface (manifest, index lines,
// candidate feedback, supersedes-chain notes) renders `bN`; the persisted
// layer (index/compressedIds/supersedes/JSONL) keeps entry ids and the mapping
// is never written to disk. Numbers are minted monotonically in JOURNAL order
// the first time an id is seen and never recycled (compressed/superseded ids
// keep theirs), so a restart replays the identical numbering by walking the
// same entries — holes from folded blocks are preserved by construction.
//
// The same walk collects the context_status tool-pair facts (spec §6 v10): the
// pairs are never compression candidates, and the first accSummary AFTER a
// pair in the journal (= the next successful compress) retires it from the
// projection entirely — storage untouched, derived purely from the journal so
// restarts land on the same sets with zero extra persistence.
import type { AgentMessage } from "@oh-my-pi/pi-agent-core";
import { getMessageFromEntry } from "@oh-my-pi/pi-agent-core/compaction/messages";
import type { SessionEntry } from "@oh-my-pi/pi-coding-agent";
import { messageFingerprint } from "./acc-fingerprint.ts";
import { splitBlocks } from "./acc-projection.ts";
import { isAccHintCustomType, isAccSummaryCustomType } from "./acc-persist.ts";

/** Pseudo-id prefix for view messages absent from the journal (never a legal manifest id). */
export const ACC_VIEW_PSEUDO_PREFIX = "view:";

/** Fingerprint window for aligning a view message against the journal. */
const ACC_ALIGN_WINDOW = 64;

/**
 * Whether a toolResult closed a context_status call. Two call forms reach the journal: the tool
 * itself, and the harness's `write` + xd:// device dispatch. The latter executes the target tool
 * under the SAME toolCallId (packages/coding-agent/src/tools/xdev.ts dispatchXdevTool), so the
 * entry is recorded under `write` and the target's name survives only as `details.xdev.tool`.
 */
function isContextStatusResult(m: { toolName?: string; details?: unknown }): boolean {
	if (m.toolName === "context_status") return true;
	const details = m.details as { xdev?: { tool?: string }; toolCommands?: Array<{ tool?: string }> } | undefined;
	if (details?.xdev?.tool === "context_status") return true;
	return Array.isArray(details?.toolCommands) && details.toolCommands.some((c) => c?.tool === "context_status");
}

/**
 * Attach journal entry ids to a request view (the manifest's block-id
 * namespace). In-order greedy fingerprint match: view messages derive from
 * journal entries in order, with base-synthetic messages interleaved (they
 * consume no journal slot); the window only guards pathological drift.
 *
 * `from` narrows the scan to the current branch's alignment origin: a message
 * id starts at that message (inclusive), any other entry id (a reset boundary)
 * starts after it. Retained tails sit before their compaction entry in the
 * journal while appearing after the zone in the view, and a post-reset branch
 * can exceed the 64-entry window from the branch head — both would misalign
 * the scan if it always started at index 0 (spec R2).
 */
export function annotateView(view: readonly AgentMessage[], entries: readonly SessionEntry[], from?: string): Array<{ id: string; message: AgentMessage }> {
	let scan = entries;
	if (from !== undefined) {
		const at = entries.findIndex((e) => e.id === from);
		if (at >= 0) scan = getMessageFromEntry(entries[at]) ? entries.slice(at) : entries.slice(at + 1);
	}
	const journal = scan.flatMap((e) => {
		const message = getMessageFromEntry(e);
		return message ? [{ id: e.id, message }] : [];
	});
	const fps = journal.map((e) => messageFingerprint(e.message));
	let ptr = 0;
	const ids = view.map((m) => {
		const fp = messageFingerprint(m);
		for (let k = ptr; k < fps.length && k - ptr < ACC_ALIGN_WINDOW; k++) {
			if (fps[k] === fp) {
				ptr = k + 1;
				return journal[k].id;
			}
		}
		return null;
	});
	return view.map((m, j) => ({ id: ids[j] ?? `${ACC_VIEW_PSEUDO_PREFIX}${j}`, message: m }));
}

/** Session-level bN registry + context_status-pair facts, replayed from the journal (spec §3/§6 v10). */
export class AccRefBook {
	#shortOf = new Map<string, string>(); // block id -> "bN"
	#idOf = new Map<string, string>(); // "bN" -> block id
	#next = 1;
	/** Entry ids the journal walk already numbered (prune rewrites keep ids, so ids are the stable key). */
	#walked = new Set<string>();
	/** Result-block ids of context_status pairs no later successful compress has retired: candidate-excluded, still rendered. */
	readonly liveStatusResults = new Set<string>();
	/** Result-block ids of context_status pairs a successful compress already retired: dropped from the projection (pair-wise). */
	readonly droppedStatusResults = new Set<string>();
	/** Entry ids of persisted accHint messages no later successful compress has retired: never candidates, still rendered. */
	readonly liveHintIds = new Set<string>();
	/** Entry ids of persisted accHint messages retired by a later successful compress: dropped from the projection. */
	readonly droppedHintIds = new Set<string>();

	/**
	 * Walk the journal in order, numbering unseen block ids (message blocks by
	 * splitBlocks id derivation, accSummary entries by their own id) and
	 * updating the context_status-pair sets. Idempotent and incremental; the
	 * journal is append-only, so first-seen order == journal order and a
	 * restart replays identical numbers.
	 */
	sync(entries: readonly SessionEntry[]): void {
		for (const e of entries) {
			if (this.#walked.has(e.id)) continue;
			this.#walked.add(e.id);
			if (e.type === "message") {
				// Zero-counter pass: ids only (presence of thinking/text blocks
				// follows the same splitBlocks logic the projection uses); the image
				// counter is zeroed too so numbering never pays to decode a picture.
				for (const b of splitBlocks([{ id: e.id, message: e.message }], () => 0, undefined, () => 0)) this.assign(b.id);
				const m = e.message as { role?: string; toolName?: string; details?: unknown };
				if (m.role === "toolResult" && isContextStatusResult(m)) this.liveStatusResults.add(e.id);
			} else if (e.type === "custom_message" && isAccHintCustomType(e.customType)) {
				this.liveHintIds.add(e.id);
			} else if (e.type === "custom" && isAccSummaryCustomType(e.customType)) {
				this.assign(e.id);
				// A successful compress landed: every context_status pair and persisted hint
				// so far is stale — retire them from the projection.
				for (const id of this.liveStatusResults) this.droppedStatusResults.add(id);
				this.liveStatusResults.clear();
				for (const id of this.liveHintIds) this.droppedHintIds.add(id);
				this.liveHintIds.clear();
			}
		}
	}

	/** Mint (or look up) the label for one id; summaries appended mid-turn take their number here (journal tail). */
	assign(id: string): string {
		let label = this.#shortOf.get(id);
		if (label === undefined) {
			label = `b${this.#next++}`;
			this.#shortOf.set(id, label);
			this.#idOf.set(label, id);
		}
		return label;
	}

	/** The label the next assign() mints: compress telemetry counts the new block's render before its journal id exists. */
	nextRef(): string {
		return `b${this.#next}`;
	}

	/** The bN label of a known id (undefined for pseudo/unknown ids). */
	shortRef(id: string): string | undefined {
		return this.#shortOf.get(id);
	}

	/** Model-facing label: bN when known, the raw id otherwise (pure renders' default stays identity). */
	label(id: string): string {
		return this.#shortOf.get(id) ?? id;
	}

	/** Tool-entry decode (spec §3): bN -> block id; anything else passes through for the §6 validation to judge. */
	resolve(ref: string): string {
		return this.#idOf.get(ref) ?? ref;
	}
}
