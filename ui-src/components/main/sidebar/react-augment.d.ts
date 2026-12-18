// @types/react 19 has no onSelectStart, and react-dom never registers a selectstart listener
// (the prop is ignored at runtime). The Sidebar's onSelectStart handler needs the attribute to
// type-check, so this augmentation adds exactly that one optional prop to DOMAttributes.
import type { ReactEventHandler } from "react";

declare module "react" {
  interface DOMAttributes<T> {
    onSelectStart?: ReactEventHandler<T> | undefined;
  }
}
