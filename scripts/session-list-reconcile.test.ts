// A disk-list miss must not evict a session the host still reports as pooled.
// Windows directory scans and SessionManager.create can spell the same path with
// different casing; session_unloaded, not a stale/path-mismatched list, owns slot teardown.
// Run: OMP_PROFILE=omp-desktop-test bun test scripts/session-list-reconcile.test.ts --pool=forks --poolOptions.forks.singleFork
import { beforeEach, describe, expect, test } from "bun:test";
import { createSmokeWindow } from "./ui-smoke-env";
import type { OpenSession } from "../ui-src/types/session";

createSmokeWindow();
const { useAppStore } = await import("../ui-src/store");
const { onMessage } = await import("../ui-src/store/ws");

const sessionPath = "C:\\Users\\XYS\\.omp\\sessions\\--D--project--\\live.jsonl";
const openSession = { sessionId: "pool-live", isSubagent: false } as OpenSession;

function prime(pooled: boolean) {
  useAppStore.setState({
    openSessions: new Map([[sessionPath, openSession]]),
    activePath: sessionPath,
    isCreatingNew: false,
    poolSessions: pooled ? [{ id: "pool-live", path: sessionPath, cwd: "D:\\project", title: null, busy: true, firstMessage: "hi" }] : [],
  });
}

function emptyList() {
  onMessage({
    type: "session_list",
    projects: [],
    allProjects: [],
    removedProjects: [],
    expandedProjects: [],
    pinnedSessions: [],
  });
}

describe("session_list active-session reconciliation", () => {
  beforeEach(() => prime(true));

  test("a pooled live session survives a missing or differently-spelled disk row", () => {
    emptyList();
    expect(useAppStore.getState().activePath).toBe(sessionPath);
    expect(useAppStore.getState().openSessions.has(sessionPath)).toBe(true);
    expect(useAppStore.getState().isCreatingNew).toBe(false);
  });

  test("a session absent from both disk and the host pool still returns to welcome", () => {
    prime(false);
    emptyList();
    expect(useAppStore.getState().activePath).toBeNull();
    expect(useAppStore.getState().openSessions.has(sessionPath)).toBe(false);
    expect(useAppStore.getState().isCreatingNew).toBe(true);
  });
});
