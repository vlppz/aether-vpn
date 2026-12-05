import { useSyncExternalStore } from "react";
import { isWindowActive, isWindowVisible, onWindowActiveChange, onWindowVisibleChange } from "../lib/windowActive";

/** True while the window is visible and focused. */
export function useWindowActive(): boolean {
  return useSyncExternalStore(onWindowActiveChange, isWindowActive);
}

/** True while the window is on screen, focused or not. */
export function useWindowVisible(): boolean {
  return useSyncExternalStore(onWindowVisibleChange, isWindowVisible);
}
