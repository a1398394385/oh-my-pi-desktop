// Session entry tree state, owned by the middle-column tree page.
import type { StateCreator } from "zustand";
import type { AppStore } from "./index";
import type { EntryTreeNode } from "../types/frames";

export interface EntryTreeSlice {
  entryTree: { sessionId: string | null; leafId: string | null; roots: EntryTreeNode[] } | null;
  entryTreePending: boolean;
  entryTreeFor: string | null;
  navFrom: string | null;
  entryTreeNav: boolean; // navigate_tree in flight (double-click guard)
}

export const createEntryTreeSlice: StateCreator<AppStore, [], [], EntryTreeSlice> = () => ({
  entryTree: null,
  entryTreePending: false,
  entryTreeFor: null,
  navFrom: null,
  entryTreeNav: false,
});
