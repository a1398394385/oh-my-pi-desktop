// Terminal frame bus (PTY output/exit skips the global notify, pushing straight to subscribers
// to avoid whole-tree re-renders). Stays outside zustand as a standalone module: PTY frames run at
// output rate and must never enter the store's notification cycle.
import type { TerminalFrame } from "./shapes";

const terminalListeners = new Set<(frame: TerminalFrame) => void>();
export function onTerminalFrame(fn: (frame: TerminalFrame) => void): () => boolean {
  terminalListeners.add(fn);
  return () => terminalListeners.delete(fn);
}
export function emitTerminalFrame(frame: TerminalFrame): void {
  for (const fn of terminalListeners) fn(frame);
}
