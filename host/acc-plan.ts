// ACC pure planning layer: the spec §11 parameter set, the §5.1 tier ladder,
// and the §5.2 two-dimensional decision table as one pure function (extracted
// from acc-runtime.ts so the runtime keeps only stateful machinery). Pure leaf
// module — no imports; every consumer (runtime, assembly, smokes) shares this
// single decision source.
//
// Since T6 the §5.2 table runs on both axes: the tier axis reads the anchored
// full-request total (provider prompt anchor + local delta, see
// AccRuntimeDeps.countMessages/nonMessageTokens), and the zone-size axis
// (rendered zone tokens vs window × 35%) drives the pending-strong state —
// strong execution semantics for the next compress once the total is past L1
// (riding) or past L3 (always). T7 reuses the same table for the failure exits:
// the L3 tier anchors the ultimatum round and the guard line is judged against
// the window lines derived from the same contextWindow (in acc-runtime).

// ---- parameters (spec §11; defaults are the SSOT table values) -----------------

/** Unit of a token-based ACC config field: "fixed" (tokens) or "percent" (% of model context window). */
export type AccTokenUnit = "fixed" | "percent";

export interface AccParams {
	/** Prompt tiers by full request tokens (non-message context + active blocks + rendered zone); boundaries are strict-greater (spec §5.1). */
	l1: number;
	l2: number;
	l3: number;
	/** Compressed active-zone ceiling: keep <= target (spec §6.3). */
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
	/** Compression zone ceiling: percent of window when zoneLimitUnit="percent" (default 35), or fixed tokens when "fixed". */
	zoneLimitRatio: number;
	/** Unit for zoneLimitRatio ("percent" or "fixed"). */
	zoneLimitUnit: AccTokenUnit;
}

export const ACC_DEFAULT_PARAMS: AccParams = {
	l1: 200_000,
	l2: 400_000,
	l3: 600_000,
	target: 100_000,
	minCompress: 150_000,
	summaryBudgetMax: 8_000,
	summaryDivisor: 3,
	tailTurns: 4,
	tailTokens: 10_000,
	tailUserMessages: 20,
	milestoneSteps: 10,
	zoneLimitRatio: 35,
	zoneLimitUnit: "percent",
};

/** Default percentages of model context window when a token field uses unit="percent" without an explicit value (DSH-tuned). */
export const ACC_DEFAULT_PERCENT_PARAMS = {
	l1: 25,
	l2: 50,
	l3: 80,
	target: 10,
	minCompress: 15,
	summaryBudgetMax: 1,
	tailTokens: 1,
	zoneLimitRatio: 35,
} as const;

/**
 * Prompt tier for a projected context size — the anchored full-request total
 * (spec §5.1 decision table, strict >).
 */
export function computeTier(totalTokens: number, p: AccParams = ACC_DEFAULT_PARAMS): "none" | "L1" | "L2" | "L3" {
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
export function milestoneFor(totalTokens: number, p: AccParams = ACC_DEFAULT_PARAMS): number {
	if (totalTokens <= p.l2 || p.milestoneSteps <= 0 || p.l3 <= p.l2) return 0;
	if (totalTokens > p.l3) return p.milestoneSteps;
	return Math.min(p.milestoneSteps, Math.ceil(((totalTokens - p.l2) * p.milestoneSteps) / (p.l3 - p.l2)));
}

/** The §5.2 two-dimensional decision table as the single implementation. */
export interface AccRoundPlan {
	tier: "none" | "L1" | "L2" | "L3";
	/** Compress method allowed this round: past L3, or pending-strong riding (§5.2). */
	method: "normal" | "strong";
	/** Zone over its line (window × ACC_ZONE_LIMIT_RATIO): the pending-strong state (§5.2 rows 5/6). */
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
	p: AccParams = ACC_DEFAULT_PARAMS,
	zone?: { tokens: number; limitTokens: number },
): AccRoundPlan {
	const pendingStrong = zone !== undefined && zone.limitTokens > 0 && zone.tokens > zone.limitTokens;
	const strong = totalTokens > p.l3 || (pendingStrong && totalTokens > p.l1);
	return { tier: computeTier(totalTokens, p), method: strong ? "strong" : "normal", pendingStrong };
}

/** Zone budget line = window × this ratio (spec §11 zone-limit row). */
export const ACC_ZONE_LIMIT_RATIO = 0.35;

/** Resolve the zone budget line in tokens from contextWindow and AccParams (0 = unlimited). */
export function computeZoneLimitTokens(contextWindow: number, p: AccParams = ACC_DEFAULT_PARAMS): number {
	if (p.zoneLimitUnit === "fixed") return Math.max(0, Math.floor(p.zoneLimitRatio));
	return contextWindow > 0 ? Math.floor(contextWindow * (p.zoneLimitRatio / 100)) : 0;
}

/** Rendered manifest section stays under this many tokens; overflow drops the tail (spec §11). */
export const ACC_MANIFEST_RENDER_BUDGET = 8_000;

/** Summary budget = min((compressed + merged old summaries) ÷ divisor, cap) (spec §6.5/§11). */
export function computeSummaryBudget(
	compressedTokens: number,
	mergedOldSummaryTokens: number,
	p: AccParams = ACC_DEFAULT_PARAMS,
): number {
	return Math.min(Math.floor((compressedTokens + mergedOldSummaryTokens) / p.summaryDivisor), p.summaryBudgetMax);
}

/** Per-million-token (or uniform per-token) model rates used for breakeven estimation. */
export interface AccModelCost {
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
	cost: AccModelCost | null | undefined;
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
 * Read the `acc` section of omp-desktop.json into params. Unknown or invalid
 * entries fall back to the §11 defaults (same lenient contract as the other
 * acc.* readers in profile.ts).
 *
 * tierMode selects the l1/l2/l3 storage semantics: "absolute" (token counts,
 * the default) or "percent" (shares of the session model's contextWindow,
 * converted here into token lines so computeTier/computeRoundPlan stay in
 * tokens). Percent mode without a usable window keeps the default absolute
 * lines and warns once on stderr — reading the percentages as token counts
 * (25/50/75) would pin every session at L3 and force a compression per turn.
 */
const TOKEN_UNIT_FIELDS = [
	{ key: "l1", unitKey: "l1Unit", tierFallback: true },
	{ key: "l2", unitKey: "l2Unit", tierFallback: true },
	{ key: "l3", unitKey: "l3Unit", tierFallback: true },
	{ key: "target", unitKey: "targetUnit", tierFallback: false },
	{ key: "minCompress", unitKey: "minCompressUnit", tierFallback: false },
	{ key: "summaryBudgetMax", unitKey: "summaryBudgetMaxUnit", tierFallback: false },
	{ key: "tailTokens", unitKey: "tailTokensUnit", tierFallback: false },
] as const;

let percentFallbackWarned = false;
export function accParamsFromConfig(section: unknown, contextWindow?: number): AccParams {
	const p = { ...ACC_DEFAULT_PARAMS };
	if (!section || typeof section !== "object") return p;
	const s = section as Record<string, unknown>;
	const windowOk = typeof contextWindow === "number" && contextWindow > 0;
	const legacyPercent = s.tierMode === "percent";
	let usedPercentWithoutWindow = false;

	for (const { key, unitKey, tierFallback } of TOKEN_UNIT_FIELDS) {
		const rawUnit = s[unitKey];
		const unit: AccTokenUnit =
			rawUnit === "percent" || rawUnit === "fixed" ? rawUnit : tierFallback && legacyPercent ? "percent" : "fixed";
		const v = s[key];
		const hasValue = typeof v === "number" && Number.isFinite(v) && v >= 0;
		if (!hasValue) {
			// Explicit per-field percent unit without an override value uses the tuned percent default.
			if (rawUnit === "percent") {
				if (windowOk) p[key] = Math.round((ACC_DEFAULT_PERCENT_PARAMS[key] / 100) * contextWindow!);
				else usedPercentWithoutWindow = true;
			}
			continue;
		}
		if (unit === "fixed") {
			p[key] = v;
		} else if (windowOk) {
			p[key] = Math.round((v / 100) * contextWindow!);
		} else {
			usedPercentWithoutWindow = true;
		}
	}
	if (usedPercentWithoutWindow && !percentFallbackWarned) {
		percentFallbackWarned = true;
		process.stderr.write("acc: percent unit configured without a usable contextWindow; keeping the default absolute lines\n");
	}
	for (const key of ["summaryDivisor", "tailTurns", "tailUserMessages", "milestoneSteps"] as const) {
		const v = s[key];
		if (typeof v === "number" && Number.isFinite(v) && v >= 0) p[key] = v;
	}
	const zoneUnit: AccTokenUnit = s.zoneLimitUnit === "fixed" ? "fixed" : "percent";
	const rawZone = s.zoneLimitRatio;
	if (typeof rawZone === "number" && Number.isFinite(rawZone) && rawZone >= 0) {
		p.zoneLimitUnit = zoneUnit;
		p.zoneLimitRatio = rawZone;
	} else if (zoneUnit === "fixed") {
		p.zoneLimitUnit = "fixed";
		p.zoneLimitRatio = 35_000;
	}
	return p;
}
