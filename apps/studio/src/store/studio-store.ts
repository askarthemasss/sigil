import { signal } from "@angular/core";
import {
  createPackState,
  mergePackState,
  PACK_STORAGE_KEY,
  type ExtendedStudioState,
} from "./pack-state.js";

export function packStore() {
  const initial = createPackState((change) => {
    const previous = state();
    const next = { ...previous, ...(typeof change === "function" ? change(previous) : change) };
    state.set(next);
    try {
      localStorage.setItem(PACK_STORAGE_KEY, JSON.stringify({ state: next, version: 0 }));
    } catch {
      /* Storage is optional. */
    }
  });
  const state = signal<ExtendedStudioState>(initial);
  try {
    const saved = JSON.parse(localStorage.getItem(PACK_STORAGE_KEY) ?? "null");
    if (saved && !saved.version) state.set(mergePackState(saved.state, initial));
  } catch {
    /* A corrupt entry must not prevent startup. */
  }
  return state.asReadonly();
}
export const pack = packStore();
