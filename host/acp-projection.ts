// ACP block model + projection core (spec §3/§4): pure functions, no session wiring.
//
// The storage layer stays untouched (base SessionEntry per entry, one UUID each).
// Logical blocks are derived on demand from the message view the host assembles:
//   user / bashExecution / hookMessage ... -> 1 block (id = entry id)
//   assistant -> optional thinking block `entryId#t` + optional text block `entryId#x`
//                tool pairs are NOT assistant blocks: the tool_use body belongs to
//                the pair, and the pair's block id is the result entry's id
//   acpSummary custom entry -> compaction-zone member, rendered by the projection
//
// Projection = compression zone (rendered user text segments) + active zone
// (block-level filtered omp-domain messages). Wire-shape reassembly (Anthropic
// aggregation / OpenAI multi-message) is done by the base provider layer; the
// host only filters inside the domain, and filtering is pair-granular by
// construction (a tool_use rides with its result's block id, so removal never
// splits a pair). Pairing gaps INHERITED from the source view (aborted-turn
// dangling calls, base-synthesized skipped results) are passed through as-is:
// the provider transform layer re-pairs them per request (synthesizing aborted
// placeholder results), so failing loudly here would only disable compression
// for a condition the wire tolerates. A gap is still logged once per request
// so a manifest-validation hole remains observable.
import type { AgentMessage, Tokenizer } from "@oh-my-pi/pi-agent-core";
import type { AssistantMessage, Message, Model, ToolResultMessage, UserMessage } from "@oh-my-pi/pi-ai";
import { clampProviderContextImages } from "@oh-my-pi/pi-coding-agent/session/provider-image-budget";
import { base64ImageSize, estimateImageTokens, type ImageDetail } from "@oh-my-pi/pi-agent-core/image-tokens";
import { messageFingerprint } from "./acp-fingerprint.ts";

/** Token counter bound to the active model's Tokenizer (byte-estimate fallback is built in). */
export type CountTokens = (text: string) => number;

/** Image charge of one content block; the host binds it to the session model's Tokenizer (spec §8). */
export type CountImage = (image: { data: string; detail?: ImageDetail }) => number;

/**
 * Encrypted-reasoning charge of one assistant message: 0 when the provider bills
 * no signature at all (catalog `thinking-replay-tokens: none`), the turn's output
 * delta when it replays natively (`output`), the signature's bytes otherwise.
 */
export type CountSignatureTokens = (message: AssistantMessage) => number;

/** Whole-list count from the base counter; the local side of the provider anchor arithmetic (§5.1). */
export type CountMessages = (messages: readonly AgentMessage[]) => number;

/**
 * Signature share of one assistant message, read off the base counter's own
 * encrypted-reasoning increment so the block price follows the catalog's
 * thinking-replay axis instead of a host-side provider table.
 */
export const signatureTokensOf =
	(tokenizer: Tokenizer): CountSignatureTokens =>
	(m) =>
		tokenizer.countMessage(m) - tokenizer.countMessage(m, { excludeEncryptedReasoning: true });

/** Fallback for pure-function callers: the wire rule the base tokenizer uses without a catalog image rule. */
const defaultCountImage: CountImage = (image) => estimateImageTokens(base64ImageSize(image.data), image.detail);

/** One journaled message plus the id of the entry that stored it (the block id namespace). */
export interface AcpSourceMessage {
	id: string;
	message: AgentMessage;
}

export type AcpBlockKind = "user" | "result" | "thinking" | "text";

/** A logical block: the unit the compression manifest talks about (spec §3). */
export interface AcpBlockInfo {
	id: string;
	kind: AcpBlockKind;
	/** Entry id the block was derived from. */
	sourceId: string;
	/** Set for kind "result": pairs this block with the tool_use of the same call id. */
	toolCallId?: string;
	/** Token size (post-prune value, per spec §4 prune note). */
	tokens: number;
	/** Short intent line for manifest/index rendering. */
	intent: string;
	/**
	 * kind "user" only: true when the block is an actual user request.
	 * Developer injections and synthetic auto-continues also land here, so the
	 * tail floor (tailUserMessages) must not count them as user messages.
	 */
	userInput?: boolean;
}

/** Index line of a compaction block (spec §9 `index: [{ id, tokens, intent }]`). */
export interface AcpIndexLine {
	id: string;
	tokens: number;
	intent: string;
}

/** Compaction block payload, mirroring the persisted acpSummary custom-entry `data` (spec §9). */
export interface AcpCompactionBlock {
	/** The acpSummary entry's own id (recall target). */
	id: string;
	summary: string;
	index: AcpIndexLine[];
	meta: {
		createdAt: number;
		depth: number;
		/** "base" marks the synthesized block of a base compaction boundary (never persisted as acpSummary). */
		method: "normal" | "strong" | "base";
		/** Ids of superseded compaction blocks; those drop out of the rendered zone. */
		supersedes?: string[];
	};
}

function truncIntent(s: string, n = 100): string {
	const t = s.replace(/\s+/g, " ").trim();
	return t.length <= n ? t : `${t.slice(0, n - 1)}…`;
}

export function flattenText(content: string | readonly unknown[] | undefined): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.map((c): string => {
			if (!c || typeof c !== "object") return "";
			if (c.type === "text") return c.text;
			if (c.type === "thinking") return c.thinking;
			return "";
		})
		.join("");
}

/**
 * Text plus the image charge of one message content: the base tokenizer prices
 * image blocks by pixel size ({@link estimateImageContentTokens}), and a block
 * that dropped that charge would under-read its own size — and every tier/
 * budget verdict derived from it — by the whole image cost.
 */
function splitContent(
	content: string | readonly unknown[] | undefined,
	countImage: CountImage,
): { text: string; imageTokens: number } {
	if (typeof content === "string") return { text: content, imageTokens: 0 };
	if (!Array.isArray(content)) return { text: "", imageTokens: 0 };
	let text = "";
	let imageTokens = 0;
	for (const c of content) {
		if (!c || typeof c !== "object") continue;
		if (c.type === "text") text += c.text;
		else if (c.type === "thinking") text += c.thinking;
		else if (c.type === "image") imageTokens += countImage(c);
	}
	return { text, imageTokens };
}

/**
 * Split a source message view into logical blocks (spec §3). Deterministic and
 * side-effect free; block ids derive only from entry ids, so a manifest built
 * from an earlier split stays valid as long as the entry ids survive.
 *
 * `memo` caches block token counts keyed by message fingerprint + block
 * suffix + text length (spec §8: the base WeakMap memo misses every round on
 * the context event's fresh copies, so the host keeps its own Map). The length
 * term is what catches prune rewrites that a head-only fingerprint would miss.
 *
 * `countImage` prices `image` blocks, which carry no text: the host binds it to
 * the session Tokenizer so a block reads exactly as large as the base counter
 * charges it. Callers that only need ids pass a zero counter.
 *
 * `countSignatureTokens` prices the encrypted-reasoning payload of a thinking
 * block. Omitted, the signature's own bytes are charged — right for a provider
 * that bills them, wrong for one that bills nothing (kimi) or replays the
 * reasoning at output size (Claude). The host binds it to the base counter's
 * own increment so the block never disagrees with the provider's bill.
 */
export function splitBlocks(
	source: readonly AcpSourceMessage[],
	countTokens: CountTokens,
	memo?: Map<string, number>,
	countImage: CountImage = defaultCountImage,
	countSignatureTokens?: CountSignatureTokens,
): AcpBlockInfo[] {
	const blocks: AcpBlockInfo[] = [];
	// tool_use bodies ride with their result block (spec §3), so their cost is
	// charged to the owning result block: the pair leaves the request together
	// on compression, and every consumer derived from splitBlocks (activity
	// zone, tier lines, manifest ranking) must see the pair's full size. Calls
	// without a settled result (unfinished turn) stay uncounted — they are a
	// transient request tail, not compression candidates.
	const callTokens = new Map<string, number>();
	const callIntents = new Map<string, string>();
	for (const { id, message } of source) {
		// Memo key basis: fingerprint identifies the message, suffix separates
		// the #t/#x blocks of one assistant message, length detects rewrites.
		const fp = memo ? messageFingerprint(message) : "";
		const count = (text: string, suffix = ""): number => {
			if (!memo) return countTokens(text);
			const key = `${fp}|${suffix}|${text.length}`;
			let n = memo.get(key);
			if (n === undefined) {
				n = countTokens(text);
				memo.set(key, n);
			}
			return n;
		};
		if (message.role === "user" || message.role === "developer") {
			const { text, imageTokens } = splitContent(message.content, countImage);
			blocks.push({
				id,
				kind: "user",
				sourceId: id,
				tokens: count(text) + imageTokens,
				intent: truncIntent(text),
				userInput: message.role === "user" && message.synthetic !== true,
			});
		} else if (message.role === "toolResult") {
			const { text, imageTokens } = splitContent(message.content, countImage);
			blocks.push({
				id,
				kind: "result",
				sourceId: id,
				toolCallId: message.toolCallId,
				tokens: count(text) + imageTokens + (callTokens.get(message.toolCallId) ?? 0),
				intent: callIntents.get(message.toolCallId) ?? truncIntent(`${message.toolName}: ${text}`),
			});
		} else if (message.role === "assistant") {
			let thinking = "";
			// Providers bill the opaque signature riding along a thinking block by the
			// catalog's thinking-replay axis: `signature` charges its bytes, `output`
			// the turn's reasoning, `none` nothing (kimi). `countSignatureTokens`
			// carries that decision; a caller without one keeps the byte charge.
			let signature = "";
			let text = "";
			// tool_use bodies ride with their result block, never split into their own.
			for (const c of message.content) {
				if (c.type === "thinking") {
					thinking += c.thinking;
					if (c.thinkingSignature) signature += c.thinkingSignature;
				} else if (c.type === "redactedThinking") thinking += c.data;
				else if (c.type === "text") text += c.text;
				else if (c.type === "toolCall") {
					const input = JSON.stringify(c.arguments);
					callTokens.set(c.id, count(`${c.name} ${input}`, "c"));
					// Tools whose `intent` is a function (eval: `title`, checkpoint: `goal`) get no
					// injected `i` (agent-loop's resolveIntentMode omits it), so read their own field.
					const own = [c.arguments.i, c.arguments.title, c.arguments.goal].find(
						(v): v is string => typeof v === "string" && v.trim() !== "",
					);
					callIntents.set(c.id, truncIntent(`${c.name}: ${own ?? input}`));
				}
			}
			if (thinking || signature) {
				// A negative increment would shrink the block below its visible text;
				// the provider never bills less than the text it received.
				const signatureTokens = countSignatureTokens
					? Math.max(0, countSignatureTokens(message))
					: count(signature, "s");
				blocks.push({
					id: `${id}#t`,
					kind: "thinking",
					sourceId: id,
					tokens: count(thinking, "t") + (signature ? signatureTokens : 0),
					intent: truncIntent(thinking),
				});
			}
			if (text)
				blocks.push({ id: `${id}#x`, kind: "text", sourceId: id, tokens: count(text, "x"), intent: truncIntent(text) });
		}
		// Custom agent messages and anything else are not compression candidates; skip.
	}
	return blocks;
}

/**
 * Render one compaction block as its user-role text segment (spec §4.1):
 * header + summary only. The per-block index render was dropped together with
 * recall_block (0 uses across 84 blocks in production journals): the index
 * stays in the persisted data as the record of what each block folded, but it
 * no longer costs context tokens.
 * `refOf` re-labels ids as short refs on model-facing surfaces (spec §3 v10);
 * the default keeps raw ids for pure-function callers.
 */
export function renderCompactionBlock(b: AcpCompactionBlock, refOf?: (id: string) => string): string {
	// Base boundaries render a fixed marker: the compaction entry id, time and
	// block count are base bookkeeping, not summary content the model can use.
	if (b.meta.method === "base") return `[acp-base]\n${b.summary}`;
	const ref = refOf ?? ((id: string) => id);
	return (
		`[acp-summary id=${ref(b.id)} time=${new Date(b.meta.createdAt).toISOString()} ` +
		`depth=${b.meta.depth} blocks=${b.index.length} method=${b.meta.method}]\n${b.summary}`
	);
}

/**
 * Assert the tool_use/result pairing invariant on a projected message sequence
 * (spec §3/§4.3). `exemptUseIds` marks tool_use blocks that never had a result
 * in the source (unfinished turn — they cannot enter the compression manifest).
 */
export function assertToolPairing(messages: readonly AgentMessage[], exemptUseIds?: ReadonlySet<string>): void {
	const uses = new Set<string>();
	const results = new Set<string>();
	for (const m of messages) {
		if (m.role === "assistant") {
			for (const c of m.content) {
				if (c.type === "toolCall" && !exemptUseIds?.has(c.id)) uses.add(c.id);
			}
		} else if (m.role === "toolResult") {
			results.add(m.toolCallId);
		}
	}
	for (const id of uses) if (!results.has(id)) throw new Error(`acp projection: tool_use ${id} has no result`);
	for (const id of results) if (!uses.has(id)) throw new Error(`acp projection: tool result ${id} has no tool_use`);
}

/**
 * Shared active-zone filtering for the request projection and the takeover
 * input: one implementation so a manifest id and the messages the model sees
 * can never disagree. Ids are preserved on every output (the caller needs the
 * journal mapping). `compactionSummary` messages are dropped unconditionally:
 * non-degraded callers render the base boundary as a zone block instead, and
 * degraded callers never reach this function.
 */
function filterActiveSource(
	source: readonly AcpSourceMessage[],
	keptBlockIds: ReadonlySet<string>,
	countTokens: CountTokens,
	onPairingGap?: (err: Error) => void,
): AcpSourceMessage[] {
	const blocks = splitBlocks(source, countTokens);
	// toolCallId -> owning pair block; a tool_use body rides with its result.
	const pairByCallId = new Map<string, string>();
	for (const b of blocks) if (b.toolCallId !== undefined) pairByCallId.set(b.toolCallId, b.id);
	// tool_use ids with no settled result: unfinished turn, exempt from pairing.
	const unfinishedUseIds = new Set<string>();
	for (const { message } of source)
		if (message.role === "assistant")
			for (const c of message.content) if (c.type === "toolCall" && !pairByCallId.has(c.id)) unfinishedUseIds.add(c.id);

	const out: AcpSourceMessage[] = [];
	for (const { id, message } of source) {
		if (message.role === "compactionSummary") continue;
		if (message.role === "assistant") {
			const filtered = message.content.filter((c) => {
				if (c.type === "toolCall") {
					const pairId = pairByCallId.get(c.id);
					// No settled result = unfinished turn: the pair is not a
					// compression candidate, keep the call as-is.
					return pairId === undefined ? true : keptBlockIds.has(pairId);
				}
				if (c.type === "thinking" || c.type === "redactedThinking") return keptBlockIds.has(`${id}#t`);
				if (c.type === "text") return keptBlockIds.has(`${id}#x`);
				return true;
			});
			// Every block compressed away -> the whole assistant message drops (spec §4.2).
			if (filtered.length === 0) continue;
			const projected: AssistantMessage = { ...message, content: filtered };
			out.push({ id, message: projected });
		} else if (message.role === "toolResult") {
			if (!keptBlockIds.has(id)) continue;
			const kept: ToolResultMessage = { ...message };
			out.push({ id, message: kept });
		} else if (message.role === "user" || message.role === "developer") {
			if (!keptBlockIds.has(id)) continue;
			out.push({ id, message });
		}
		// Custom agent messages pass through untouched (not compression candidates).
		else out.push({ id, message });
	}

	// Pairing gaps inherited from the source view (aborted-turn dangling calls,
	// base-synthesized results) are passed through untouched: the provider
	// transform layer re-pairs the wire per request. Filtering itself is
	// pair-granular (see pairByCallId above), so any gap reported here points
	// at the source view or a manifest-validation hole, not at removal.
	try {
		assertToolPairing(
			out.map((s) => s.message),
			unfinishedUseIds,
		);
	} catch (err) {
		onPairingGap?.(err instanceof Error ? err : new Error(String(err)));
	}
	return out;
}

/**
 * Active-zone messages only (the takeover input): the request projection without
 * the rendered zone, with source ids preserved so the caller can cut at a real
 * journal entry id.
 */
export function projectActiveMessages(
	source: readonly AcpSourceMessage[],
	keptBlockIds: ReadonlySet<string>,
	countTokens: CountTokens,
): AcpSourceMessage[] {
	return filterActiveSource(source, keptBlockIds, countTokens);
}

/**
 * `source` as the wire carries it: every active-zone message is replaced by
 * the copy the base's own image clamp returns.
 *
 * Right before the provider call the base drops the oldest image blocks of a
 * request past the model's image cap (clampProviderContextImages: the
 * catalog's `image-count-budget`, floor 5 for a host without one). That runs
 * after the context event this projection reads, so pricing the raw view
 * charged every historical screenshot while only the newest few left the
 * process (BUG-184: 147K phantom tokens on a 112-screenshot session). Calling
 * the base function keeps the cap decision in one place.
 *
 * Only active-zone messages enter the clamp: images inside folded blocks
 * never reach the provider and must not spend the cap, so the kept-id set is
 * derived first (block ids never depend on the clamp — zero counters do).
 * Alignment has to precede the clamp (its placeholder changes the
 * fingerprint), and the caller keeps the unclamped source — the clamp is not
 * monotonic, since folding the newest images into the zone lets older ones
 * back under the cap.
 *
 * `model` is `deps.model`, widened to `unknown` for fixtures that bind
 * partial models; anything without an image input list is returned untouched.
 * `compressed` / `retired` are the block-id sets already out of the active zone.
 */
export function clampSourceImages(
	source: readonly AcpSourceMessage[],
	compressed: ReadonlySet<string>,
	retired: ReadonlySet<string>,
	model: unknown,
): readonly AcpSourceMessage[] {
	const input = typeof model === "object" && model !== null && "input" in model ? model.input : undefined;
	if (!Array.isArray(input) || !input.includes("image")) return source;
	const carriesImage = (message: AgentMessage): boolean => {
		if (!("content" in message) || !Array.isArray(message.content)) return false;
		const content: readonly unknown[] = message.content;
		return content.some((c) => typeof c === "object" && c !== null && "type" in c && c.type === "image");
	};
	if (!source.some(({ message }) => carriesImage(message))) return source;
	const keptBlockIds = new Set(
		splitBlocks(source, () => 0, undefined, () => 0)
			.filter((b) => !compressed.has(b.id) && !retired.has(b.id))
			.map((b) => b.id),
	);
	const sent = projectActiveMessages(source, keptBlockIds, () => 0);
	// deps.model is the SDK's Model at runtime; the guard above screens fixtures and text models.
	const target = model as Model;
	// The clamp rewrites user/developer/toolResult only; custom agent messages ride through untouched.
	const wire = sent.map(({ message }) => message) as Message[];
	const { messages } = clampProviderContextImages({ messages: wire }, target);
	const rewritten = new Map<string, AgentMessage>();
	for (const [i, { id, message }] of sent.entries()) if (messages[i] !== message) rewritten.set(id, messages[i]);
	if (rewritten.size === 0) return source;
	return source.map((s) => (rewritten.has(s.id) ? { id: s.id, message: rewritten.get(s.id)! } : s));
}

/**
 * Project a source view into the request message sequence (spec §4.1-4.3):
 * compression zone first (unsuperseded blocks, original order), then the active
 * zone filtered to `keptBlockIds`. Messages are copied on change, never mutated.
 * `refOf` rides into the zone render for short-ref labels (spec §3 v10).
 */
export function projectContext(
	source: readonly AcpSourceMessage[],
	keptBlockIds: ReadonlySet<string>,
	compactionBlocks: readonly AcpCompactionBlock[],
	countTokens: CountTokens,
	refOf?: (id: string) => string,
	onPairingGap?: (err: Error) => void,
): AgentMessage[] {
	const superseded = new Set<string>();
	for (const b of compactionBlocks) for (const s of b.meta.supersedes ?? []) superseded.add(s);

	const out: AgentMessage[] = [];
	for (const b of compactionBlocks) {
		if (superseded.has(b.id)) continue;
		const rendered: UserMessage = {
			role: "user",
			content: renderCompactionBlock(b, refOf),
			synthetic: true,
			timestamp: b.meta.createdAt,
			// Every zone block rewrites the prefix it covers; the base model
			// strips bound-thinking signatures older than this time after a
			// crash, and a base boundary must invalidate the same tail a strong
			// summary does.
			historyRewriteAt: b.meta.createdAt,
		};
		out.push(rendered);
	}
	for (const { message } of filterActiveSource(source, keptBlockIds, countTokens, onPairingGap)) out.push(message);
	return out;
}
