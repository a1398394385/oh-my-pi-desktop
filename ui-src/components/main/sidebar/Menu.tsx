// ctx-menu generic container: portaled to body (fixed positioning), so placement is measured
// after mount. place(menuRect) returns the desired [left, top] visual coordinates; Menu applies
// the zoom compensation the caller expects.
import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { effZoom } from "../../../store";

export default function Menu({ place, onClose, children }: {
  place: (mr: DOMRect) => [number, number];
  onClose: () => void;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Placement reads the menu's actual size, so it runs in a layout effect (before paint)
  useLayoutEffect(() => {
    const el = ref.current!; // non-null: the portal content is mounted before this effect runs
    const z = effZoom(); // fixed-menu coordinate compensation: set zoom first, then divide back
    // zoom must land before measuring: place() mixes mr with visual anchor/viewport rects,
    // so mr has to be visual too
    el.style.zoom = String(z);
    const [left, top] = place(el.getBoundingClientRect());
    el.style.left = left / z + "px";
    el.style.top = top / z + "px";
  });
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose(); // in a window listener e.target is always a Node at runtime
    };
    window.addEventListener("click", onClick);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);
  return createPortal(
    <div className="ctx-menu" ref={ref}>
      {children}
    </div>,
    document.body,
  );
}
