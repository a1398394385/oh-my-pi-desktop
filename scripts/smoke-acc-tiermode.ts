// ACC T12 smoke: accParamsFromConfig dual-mode tier thresholds (absolute/percent).
// Pure parameter coverage — no session or profile data is touched.
// Usage: OMP_PROFILE=omp-desktop-test bun run scripts/smoke-acc-tiermode.ts
import { TEST_PROFILE } from "./smoke-profile.ts";
import assert from "node:assert/strict";
import { accParamsFromConfig, ACC_DEFAULT_PARAMS, computeZoneLimitTokens } from "../host/acc-plan.ts";

assert.equal(process.env.OMP_PROFILE, TEST_PROFILE, "run with OMP_PROFILE=omp-desktop-test (never the default profile)");

// --- 1. absolute passthrough: stored values are token lines; missing = §11 default ---
const abs = accParamsFromConfig({ l1: 150_000, l2: 250_000 });
assert.equal(abs.l1, 150_000);
assert.equal(abs.l2, 250_000);
assert.equal(abs.l3, ACC_DEFAULT_PARAMS.l3);
assert.equal(abs.target, ACC_DEFAULT_PARAMS.target);

// --- 2. percent conversion against the session model's context window ---
const pct = accParamsFromConfig({ tierMode: "percent", l1: 25, l2: 50, l3: 75 }, 400_000);
assert.equal(pct.l1, 100_000);
assert.equal(pct.l2, 200_000);
assert.equal(pct.l3, 300_000);
assert.equal(accParamsFromConfig({ tierMode: "percent", l1: 10 }, 12_345).l1, 1_235); // Math.round
// Unconfigured tiers keep the absolute defaults even in percent mode ("keep current
// behavior when unconfigured" decision).
assert.equal(pct.target, ACC_DEFAULT_PARAMS.target);

// --- 3. missing/invalid window: percent keeps the default absolute lines, warns once ---
// The stored numbers are percentages, so reading them as token counts (25/50/75)
// would pin every session at L3 — the fallback must drop them, not reinterpret them.
let warned = 0;
const stderrWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = (() => {
	warned++;
	return true;
}) as typeof process.stderr.write;
assert.equal(accParamsFromConfig({ tierMode: "percent", l1: 25 }, 0).l1, ACC_DEFAULT_PARAMS.l1);
assert.equal(accParamsFromConfig({ tierMode: "percent", l1: 30 }).l1, ACC_DEFAULT_PARAMS.l1);
assert.equal(accParamsFromConfig({ tierMode: "percent", l2: 40 }, -5).l2, ACC_DEFAULT_PARAMS.l2);
assert.equal(warned, 1, "percent-without-window fallback warns exactly once");
assert.equal(accParamsFromConfig({ tierMode: "percent", l3: 50 }, 0).l3, ACC_DEFAULT_PARAMS.l3);
assert.equal(warned, 1, "module-level flag suppresses repeat warnings");
process.stderr.write = stderrWrite;

// --- 4. non-tier params pass through untouched; unknown tierMode = absolute ---
const rest = accParamsFromConfig({ tierMode: "percent", l1: 50, target: 80_000, tailTurns: 4, tailUserMessages: 3 }, 200_000);
assert.equal(rest.l1, 100_000);
assert.equal(rest.target, 80_000);
assert.equal(rest.tailTurns, 4);
assert.equal(rest.tailUserMessages, 3);
assert.equal(accParamsFromConfig({ tierMode: "bogus", l1: 7 }, 400_000).l1, 7);

// --- 5. per-field units override legacy tierMode and support budget/tail/zone fields ---
const mixed = accParamsFromConfig(
	{
		tierMode: "percent",
		l1: 25,
		l2: 200_000,
		l2Unit: "fixed",
		target: 10,
		targetUnit: "percent",
		minCompress: 15,
		minCompressUnit: "percent",
		summaryBudgetMax: 2,
		summaryBudgetMaxUnit: "percent",
		tailTokens: 5,
		tailTokensUnit: "percent",
		zoneLimitRatio: 40,
		zoneLimitUnit: "percent",
	},
	400_000,
);
assert.equal(mixed.l1, 100_000);
assert.equal(mixed.l2, 200_000);
assert.equal(mixed.target, 40_000);
assert.equal(mixed.minCompress, 60_000);
assert.equal(mixed.summaryBudgetMax, 8_000);
assert.equal(mixed.tailTokens, 20_000);
assert.equal(computeZoneLimitTokens(400_000, mixed), 160_000);

const fixedZone = accParamsFromConfig({ zoneLimitRatio: 50_000, zoneLimitUnit: "fixed" }, 0);
assert.equal(computeZoneLimitTokens(0, fixedZone), 50_000);

console.log("smoke-acc-tiermode: ok");
