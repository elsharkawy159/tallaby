import { beforeEach, describe, expect, it, vi } from "vitest";

// The store persists to localStorage, which the node test environment lacks.
const saved = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
  removeItem: (key: string) => void saved.delete(key),
});
const { selectMateShown, useMateStore } = await import("@/stores/mate.store");

describe("useMateStore", () => {
  beforeEach(() => useMateStore.setState({ isOpen: false, available: false }));

  it("opens, closes and toggles", () => {
    useMateStore.getState().setOpen(true);
    expect(useMateStore.getState().isOpen).toBe(true);
    useMateStore.getState().toggle();
    expect(useMateStore.getState().isOpen).toBe(false);
  });

  it("makes room for the panel only while Mate is on and open", () => {
    useMateStore.getState().setOpen(true);
    expect(selectMateShown(useMateStore.getState())).toBe(false);
    useMateStore.getState().setAvailable(true);
    expect(selectMateShown(useMateStore.getState())).toBe(true);
    useMateStore.getState().setOpen(false);
    expect(selectMateShown(useMateStore.getState())).toBe(false);
  });

  it("remembers only whether it is open", () => {
    const options = useMateStore.persist.getOptions();
    expect(options.name).toBe("mate-storage");
    expect(JSON.parse(saved.get("mate-storage") ?? "{}").state).toEqual({ isOpen: false });
    expect(options.partialize?.({ ...useMateStore.getState(), isOpen: true, available: true })).toEqual({ isOpen: true });
  });
});
