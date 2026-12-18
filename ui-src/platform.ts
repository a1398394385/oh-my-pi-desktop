// Platform constants: shortcut modifiers use Ctrl on Windows (the Win key is
// too system-occupied), ⌘ stays on macOS. All ⌘ chord decisions and keycap
// copy come uniformly from here.
export const IS_WINDOWS = navigator.userAgent.includes("Windows");

/** macOS-only affordances (TCC-backed permissions) key off this */
export const IS_MAC = navigator.userAgent.includes("Mac");

export const MOD = IS_WINDOWS ? "Ctrl" : "⌘";

export function modDown(e: { metaKey: boolean; ctrlKey: boolean }): boolean {
  return IS_WINDOWS ? e.ctrlKey : e.metaKey;
}
