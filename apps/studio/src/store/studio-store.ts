import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  createPackState,
  mergePackState,
  PACK_STORAGE_KEY,
  type ExtendedStudioState,
} from "./pack-state.js";

export const useStudioStore = create<ExtendedStudioState>()(
  persist(createPackState, { name: PACK_STORAGE_KEY, merge: mergePackState }),
);
