// Run: OMP_PROFILE=omp-desktop-test bun test scripts/editors.test.ts --pool=forks --poolOptions.forks.singleFork
// Windows editor discovery: bundle candidates must short-circuit before any
// `where.exe` lookup, and the CLI-shim fallback must never block the host's
// event loop (a sync spawn stalls every session for seconds on Windows).
import { describe, expect, test } from "bun:test";
import "./smoke-profile.ts";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setImmediate } from "node:timers";
import { resolveEditorDefAppPath } from "../host/editors.ts";

// Microtask resume (no async spawn) beats the check-phase immediate; an async
// child-process lookup yields to the check phase first, and a sync spawn also
// resolves before the immediate (exposing event-loop blocking).
function trackOrdering(): { order: string[] } {
  const state = { order: [] as string[] };
  setImmediate(() => state.order.push("immediate"));
  return state;
}

describe("resolveEditorDefAppPath", () => {
  test("existing bundle candidate wins without querying the CLI shim", async () => {
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "omp-editor-def-"));
    try {
      const exe = path.join(dir, "FakeEditor.exe");
      await fsp.writeFile(exe, "");
      const state = trackOrdering();
      const found = await resolveEditorDefAppPath({
        id: "fake",
        name: "Fake Editor",
        kind: "editor",
        appPath: exe,
        command: "definitely-not-on-path-omp-probe",
        windowsCommandAppNames: ["FakeEditor.exe"],
      });
      state.order.push("resolved");
      await new Promise<void>((r) => setImmediate(r));
      expect(found).toBe(exe);
      expect(state.order).toEqual(["resolved", "immediate"]);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true });
    }
  });

  test("missing bundle falls back to the CLI shim without blocking the event loop", async () => {
    if (process.platform !== "win32") return;
    const missing = path.join(os.tmpdir(), "omp-missing-editor-bundle.exe");
    const state = trackOrdering();
    const found = await resolveEditorDefAppPath({
      id: "cmd-shim",
      name: "Cmd Shim",
      kind: "editor",
      appPath: missing,
      command: "cmd",
      windowsCommandAppNames: ["cmd.exe"],
    });
    state.order.push("resolved");
    await new Promise<void>((r) => setImmediate(r));
    expect(found?.toLowerCase().endsWith("cmd.exe")).toBe(true);
    expect(state.order).toEqual(["immediate", "resolved"]);
  });
});
