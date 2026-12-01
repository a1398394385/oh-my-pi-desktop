// ACP pure planning layer: the spec §11 parameter set, the §5.1 tier ladder,
// and the §5.2 two-dimensional decision table as one pure function (extracted
// from acp-runtime.ts so the runtime keeps only stateful machinery). Pure leaf
// module — no imports; every consumer (runtime, assembly, smokes) shares this
// single decision source.
//
// Since T6 the §5.2 table runs on both axes: the tier axis reads the anchored
// full-request total (provider prompt anchor + local delta, see
// AcpRuntimeDeps.countMessages/nonMessageTokens), and the zone-size axis
// (rendered zone tokens vs window × 35%) drives the pending-strong state —
// strong execution semantics for the next compress once the total is past L1
// (riding) or past L3 (always). T7 reuses the same table for the failure exits:
// the L3 tier anchors the ultimatum round and the guard line is judged against
// the window lines derived from the same contextWindow (in acp-runtime).

// ---- parameters (spec §11; defaults are the SSOT table values) -----------------

export interface AcpParams {
	/** Prompt tiers by full request tokens (non-message context + active blocks + rendered zone); boundaries are strict-greater (spec §5.1). */
	l1: number;
	l2: number;
	l3: number;
	/** Compressed active-zone ceiling: keep + protected <= target (spec §6.3). */
	target: number;
	/** A successful compression must fold at least this many tokens (spec §5.2). */
	minCompress: number;
	/** Hard cap of the summary budget term (spec §11 "8K"). */
	summaryBudgetMax: number;
	/** Divisor of the summary budget basis (spec §11 "÷ 3"). */
	summaryDivisor: number;
	/** Protected tail: at least this many recent turns stay uncompressed (0 = off). */
	tailTurns: number;
	/** Protected tail: at least this many recent tokens stay uncompressed (0 = off). */
	tailTokens: number;
	/**
	 * Sparse user protection: the latest N real user inputs stay uncompressed on
	 * their own, unioned with the continuous tail above — the agent run each of
	 * them started stays a compression candidate (0 = off). Counts role user
	 * messages only — synthetic auto-continues and developer injections also
	 * split into user blocks but are not user requests.
	 */
	tailUserMessages: number;
	/** Milestone sub-lines between L1 and L3 (spec §7 v10.4); 0 silences the whole segment. */
	milestoneSteps: number;
}

export const ACP_DEFAULT_PARAMS: AcpParams = {
	l1: 150_000,
	l2: 250_000,
	l3: 350_000,
	target: 100_000,
	minCompress: 20_000,
	summaryBudgetMax: 8_000,
	summaryDivisor: 3,
	tailTurns: 2,
	tailTokens: 20_000,
	tailUserMessages: 0,
	milestoneSteps: 10,
};

/**
 * Prompt tier for a projected context size — the anchored full-request total
 * (spec §5.1 decision table, strict >).
 */
export function computeTier(totalTokens: number, p: AcpParams = ACP_DEFAULT_PARAMS): "none" | "L1" | "L2" | "L3" {
	if (totalTokens > p.l3) return "L3";
	if (totalTokens > p.l2) return "L2";
	if (totalTokens > p.l1) return "L1";
	return "none";
}

/**
 * Milestone index (1..steps) of the L2..L3 band: the k-th line sits at
 * l2 + k·(l3−l2)/steps and fires once, when the zone first crosses it (skipped
 * lines are never backfilled). 0 at or below L2 — the L1..L2 band stays silent
 * (v11: only the L2..L3 climb is worth a reminder; below L2 the model owns the
 * timing undisturbed). Past L3 the index saturates at `steps`: the ultimatum
 * line stays crossed, so the L3 text is delivered once and the armed-force
 * machine owns the rest. steps = 0 keeps the whole segment silent; an l3<=l2
 * config makes it unreachable.
 */
export function milestoneFor(totalTokens: number, p: AcpParams = ACP_DEFAULT_PARAMS): number {
	if (totalTokens <= p.l2 || p.milestoneSteps <= 0 || p.l3 <= p.l2) return 0;
	if (totalTokens > p.l3) return p.milestoneSteps;
	return Math.min(p.milestoneSteps, Math.ceil(((totalTokens - p.l2) * p.milestoneSteps) / (p.l3 - p.l2)));
}

/** The §5.2 two-dimensional decision table as the single implementation. */
export interface AcpRoundPlan {
	tier: "none" | "L1" | "L2" | "L3";
	/** Compress method allowed this round: past L3, or pending-strong riding (§5.2). */
	method: "normal" | "strong";
	/** Zone over its line (window × ACP_ZONE_LIMIT_RATIO): the pending-strong state (§5.2 rows 5/6). */
	pendingStrong: boolean;
}

/**
 * State -> ephemeral tier + allowed compress method (spec §5.2 decision table).
 * The tier axis reads the projected context total (active + rendered zone);
 * boundaries are strictly greater on both axes, so a total == L3 lands in the
 * L2 tier with normal compression (acceptance 19), and a zone exactly at its
 * line is not pending. The optional `zone` axis enables the pending-strong
 * rows: over the line AND total > L1 the next compress rides strong; at or
 * under L1 it stays normal (no riding); past L3 the method is strong anyway.
 */
export function computeRoundPlan(
	totalTokens: number,
	p: AcpParams = ACP_DEFAULT_PARAMS,
	zone?: { tokens: number; limitTokens: number },
): AcpRoundPlan {
	const pendingStrong = zone !== undefined && zone.limitTokens > 0 && zone.tokens > zone.limitTokens;
	const strong = totalTokens > p.l3 || (pendingStrong && totalTokens > p.l1);
	return { tier: computeTier(totalTokens, p), method: strong ? "strong" : "normal", pendingStrong };
}

/** Zone budget line = window × this ratio (spec §11 zone-limit row). */
export const ACP_ZONE_LIMIT_RATIO = 0.35;

/** Rendered manifest section stays under this many tokens; overflow drops the tail (spec §11). */
export const ACP_MANIFEST_RENDER_BUDGET = 8_000;

/** Summary budget = min((compressed + merged old summaries) ÷ divisor, cap) (spec §6.5/§11). */
export function computeSummaryBudget(
	compressedTokens: number,
	mergedOldSummaryTokens: number,
	p: AcpParams = ACP_DEFAULT_PARAMS,
): number {
	return Math.min(Math.floor((compressedTokens + mergedOldSummaryTokens) / p.summaryDivisor), p.summaryBudgetMax);
}

/** Per-million-token (or uniform per-token) model rates used for breakeven estimation. */
export interface AcpModelCost {
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
}

/**
 * Estimate how many subsequent turns are needed to pay back one compression's
 * rebuild tax + summary output cost. Returns null when pricing is missing,
 * has no cache discount, or activeTokens is already at or below target.
 */
export function estimateBreakevenTurns(opts: {
	activeTokens: number;
	target: number;
	cost: AcpModelCost | null | undefined;
}): number | null {
	const { activeTokens, target, cost } = opts;
	if (!cost || cost.cacheRead <= 0 || cost.input <= cost.cacheRead) return null;
	const estDrop = activeTokens - target;
	if (estDrop <= 0) return null;
	const estSummary = Math.min(Math.floor(estDrop / 3), 4_000);
	const netDrop = estDrop - estSummary;
	if (netDrop <= 0) return null;
	const rebuildDiff = cost.cacheWrite > 0 ? Math.max(0, cost.cacheWrite - cost.cacheRead) : Math.max(0, cost.input - cost.cacheRead);
	const rebuildTokens = Math.min(activeTokens, target) + estSummary;
	const capex = rebuildTokens * rebuildDiff + estSummary * Math.max(0, cost.output);
	const savingPerTurn = netDrop * cost.cacheRead;
	if (savingPerTurn <= 0) return null;
	return Math.max(1, Math.ceil(capex / savingPerTurn));
}

/**
 * Read the `acp` section of omp-desktop.json into params. Unknown or invalid
 * entries fall back to the §11 defaults (same lenient contract as the other
 * acp.* readers in profile.ts).
 *
 * tierMode selects the l1/l2/l3 storage semantics: "absolute" (token counts,
 * the default) or "percent" (shares of the session model's contextWindow,
 * converted here into token lines so computeTier/computeRoundPlan stay in
 * tokens). Percent mode without a usable window keeps the default absolute
 * lines and warns once on stderr — reading the percentages as token counts
 * (25/50/75) would pin every session at L3 and force a compression per turn.
 */
let percentFallbackWarned = false;
export function acpParamsFromConfig(section: unknown, contextWindow?: number): AcpParams {
	const p = { ...ACP_DEFAULT_PARAMS };
	if (!section || typeof section !== "object") return p;
	const s = section as Record<string, unknown>;
	const windowOk = typeof contextWindow === "number" && contextWindow > 0;
	const percent = s.tierMode === "percent";
	if (percent && !windowOk && !percentFallbackWarned) {
		percentFallbackWarned = true;
		process.stderr.write("acp: tierMode=percent without a usable contextWindow; keeping the default absolute tier lines\n");
	}
	for (const key of ["l1", "l2", "l3"] as const) {
		const v = s[key];
		if (typeof v !== "number" || v < 0) continue;
		if (!percent) p[key] = v;
		else if (windowOk) p[key] = Math.round((v / 100) * contextWindow!);
	}
	for (const key of ["target", "minCompress", "summaryBudgetMax", "summaryDivisor", "tailTurns", "tailTokens", "tailUserMessages", "milestoneSteps"] as const) {
		const v = s[key];
		if (typeof v === "number" && v >= 0) p[key] = v;
	}
	return p;
}
