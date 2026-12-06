// Model-menu flyout placement regression: room is the nearest clipping ancestor
// (#main{overflow:hidden}), not the window. Before the fix the flyout only
// tested window.innerWidth, so a panel fitting the window but crossing the
// chat card's edge was sliced mid-glyph instead of flipping left.
// Usage: OMP_PROFILE=omp-desktop-test bun test scripts/place-composer-flyout.test.ts
import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { createSmokeWindow } from "./ui-smoke-env";

createSmokeWindow();
Object.defineProperty(globalThis.window, "innerWidth", { value: 1200, configurable: true });
Object.defineProperty(globalThis.window, "innerHeight", { value: 800, configurable: true });

// Dynamic imports are load-order, not style: place.ts pulls the store graph,
// which reads window/document at module scope — the happy-dom globals above
// must exist first, so a static import would evaluate it too early.
const { placeComposerFlyout } = await import("../ui-src/components/composer/place");

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left, top, width, height, right: left + width, bottom: top + height, x: left, y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

// happy-dom has no layout: element geometry is stubbed on the instances.
function geometry(el: HTMLElement, left: number, top: number, width: number, height: number): void {
  Object.defineProperties(el, {
    offsetLeft: { value: left, configurable: true },
    offsetTop: { value: top, configurable: true },
    offsetWidth: { value: width, configurable: true },
    offsetHeight: { value: height, configurable: true },
  });
}

function setup(clipRight: number, menuLeft = 480): { menu: HTMLElement; fly: HTMLElement } {
  document.body.innerHTML = "";
  const clip = document.createElement("div");
  clip.style.overflowX = "hidden";
  clip.style.overflowY = "hidden";
  clip.getBoundingClientRect = () => rect(0, 0, clipRight, 700);
  document.body.appendChild(clip);
  const composer = document.createElement("div");
  // happy-dom does not expand the overflow shorthand, and its computed style is
  // "" for unset values; real browsers always report "visible"/"hidden" per axis.
  composer.style.overflowX = "visible";
  composer.style.overflowY = "visible";
  clip.appendChild(composer);
  const menu = document.createElement("div");
  const fly = document.createElement("div");
  composer.append(menu, fly);
  geometry(menu, menuLeft, 100, 276, 200);
  menu.getBoundingClientRect = () => rect(menuLeft, 100, 276, 200);
  // The flyout's rect follows the inline left it was just given, like layout would.
  const flyRect = (): DOMRect => {
    const left = Number.parseFloat(fly.style.left) || 0;
    const top = Number.parseFloat(fly.style.top) || 0;
    return rect(left, top, 170, 180);
  };
  Object.defineProperty(fly, "offsetWidth", { value: 170, configurable: true });
  Object.defineProperty(fly, "offsetHeight", { value: 180, configurable: true });
  fly.getBoundingClientRect = flyRect;
  return { menu, fly };
}

// Clip edge at 800px while the window is 1200px wide: the flyout cannot fit to
// the menu's right (right would be 929px), so it must flip to the left.
test("flips left when the clip edge, not the window, runs out", () => {
  const { menu, fly } = setup(800);
  placeComposerFlyout(menu, fly);
  assert.equal(parseFloat(fly.style.left), 480 - 173, "flipping left of the menu");
  assert.equal(menu.style.visibility, "", "menu stays visible when the flyout flips");
});

test("stays on the right while the clip edge has room", () => {
  const { menu, fly } = setup(5000);
  placeComposerFlyout(menu, fly);
  assert.equal(parseFloat(fly.style.left), 480 + 276 + 3, "no flip while room remains");
});

test("replaces the menu in place when neither side fits", () => {
  const { menu, fly } = setup(400, 50);
  placeComposerFlyout(menu, fly);
  assert.equal(fly.style.width, "276px", "replace-in-place takes the menu's width");
  assert.equal(parseFloat(fly.style.left), 50, "replace-in-place keeps the menu's left");
  assert.equal(menu.style.visibility, "hidden", "level-1 rows must not show through");
});

test("caps max-height at the clip edge, not the window", () => {
  const { menu, fly } = setup(5000);
  Object.defineProperty(fly, "offsetHeight", { value: 700, configurable: true });
  placeComposerFlyout(menu, fly);
  assert.equal(fly.style.maxHeight, "592px", "max-height follows the clip edge");
  assert.equal(fly.style.overflowY, "auto");
});
