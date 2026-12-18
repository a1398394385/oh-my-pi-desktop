import { useEffect, useState } from "react";

// Mounting heavy code/diff rows (and their Shiki pass) inside #right's 200ms
// expand transition competes with the drawer's per-frame layout and drops
// frames. Defer that mount until the open transition finishes; when the panel
// is already open and idle, settle synchronously so file switches add no latency.
export function usePanelSettled(): boolean {
  const [settled, setSettled] = useState(() => {
    const panel = document.getElementById("right");
    if (!panel) return true;
    if (panel.classList.contains("collapsed")) return false;
    return panel.getAnimations().length === 0;
  });
  useEffect(() => {
    if (settled) return;
    const panel = document.getElementById("right");
    if (!panel) {
      setSettled(true);
      return;
    }
    let cancelled = false;
    let raf2 = 0;
    const waitForSlide = () => {
      const running = panel.getAnimations().filter((a) => a.playState === "running");
      if (running.length === 0) {
        setSettled(true);
        return;
      }
      void Promise.allSettled(running.map((a) => a.finished)).then(() => {
        if (!cancelled) setSettled(true);
      });
    };
    // Blink creates new CSS transitions during style recalc, which runs AFTER
    // that frame's rAF callbacks. If the class flip hasn't been recalculated
    // yet, getAnimations() is still empty on the first rAF — check on the second.
    const raf1 = requestAnimationFrame(() => {
      if (panel.getAnimations().length > 0) waitForSlide();
      else raf2 = requestAnimationFrame(waitForSlide);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [settled]);
  return settled;
}
