import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Tallaby Mate's panel (ROADMAP.md F-135d, docs/plans/tallaby-mate.md §2).
 * `isOpen` is remembered per browser, so Mate stays open between pages.
 * `available` is set by the launcher while it is mounted (the `mate_enabled`
 * switch is on and the seller may use the dashboard); it is never persisted, so
 * a remembered "open" never moves the page when Mate is off.
 */
interface MateState {
  isOpen: boolean;
  available: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  setAvailable: (available: boolean) => void;
}

export const MATE_STORAGE_KEY = "mate-storage";

export const useMateStore = create<MateState>()(
  persist(
    (set) => ({
      isOpen: false,
      available: false,
      setOpen: (open) => set({ isOpen: open }),
      toggle: () => set((state) => ({ isOpen: !state.isOpen })),
      setAvailable: (available) => set({ available }),
    }),
    {
      name: MATE_STORAGE_KEY,
      partialize: (state) => ({ isOpen: state.isOpen }),
    },
  ),
);

/** The page makes room for the panel only while Mate is on and open. */
export const selectMateShown = (state: Pick<MateState, "isOpen" | "available">): boolean => state.isOpen && state.available;
