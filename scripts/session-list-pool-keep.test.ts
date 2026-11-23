// session_list "disk gone" reconciliation vs persistence moves: the SDK relocates a journal
// whose owner is another process (reason "open-elsewhere") and the host follows entry.path,
// leaving this client on the pre-move path. That path is absent from the list, but the pool
// row still carries the slot's sessionId — the session is alive, so bouncing to welcome is a
// false kill (BUG-045 class). Only a session gone from BOTH list and pool bounces.
// Run: OMP_PROFILE=omp-desktop-test bun test scripts/session-list-pool-keep.test.ts --pool=forks --poolOptions.forks.singleFork
import { describe, expect, test } from "bun:test";
import { createSmokeWindow } from "./ui-smoke-env";
import type { OpenSession } from "../ui-src/types/session";

// Dynamic imports are required: the store chain reads window/localStorage at module scope,
// so the fake window has to exist before the modules load.
createSmokeWindow();
const { useAppStore } = await import("../ui-src/store");
const { onMessage } = await import("../ui-src/store/ws");

const oldPath = "/proj/s.jsonl";
const newPath = "/proj/s-moved.jsonl";

const listFrame = (path: string) =>
  ({
    type: "session_list",
    projects: [{ cwd: "/proj", sessions: [{ id: "disk-1", path, title: null, firstMessage: "", modified: new Date().toISOString(), messageCount: 1, archived: false }] }],
    allProjects: ["/proj"],
    removedProjects: [],
    expandedProjects: [],
    pinnedSessions: [],
    defaultWorkspace: "/proj",
    gitProjects: [],
    repoGroups: [],
  }) as never;

const seed = (poolPath: string) => {
  useAppStore.setState({
    openSessions: new Map([[oldPath, { sessionId: "pool-1", isSubagent: false, cwd: "/proj" } as unknown as OpenSession]]),
    activePath: oldPath,
    poolSessions: [{ id: "pool-1", path: poolPath, cwd: "/proj", title: null }],
  });
};

describe("session_list disk-gone reconciliation", () => {
  test("pre-move path stays active while the pool still holds the session", () => {
    seed(newPath);
    onMessage(listFrame(newPath));
    expect(useAppStore.getState().activePath).toBe(oldPath);
    expect(useAppStore.getState().openSessions.has(oldPath)).toBe(true);
  });

  test("session gone from the pool too bounces to welcome", () => {
    seed(newPath);
    useAppStore.setState({ poolSessions: [] });
    onMessage(listFrame(newPath));
    expect(useAppStore.getState().activePath).toBe(null);
    expect(useAppStore.getState().openSessions.has(oldPath)).toBe(false);
  });
});
