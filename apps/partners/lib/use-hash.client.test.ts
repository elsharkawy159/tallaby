import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useHash } from "./use-hash.client";

/** React itself is left out: what it is given to listen with, to read, and to use on the server. */
const store = vi.hoisted(() => ({ subscribe: (_changed: () => void) => () => {}, read: () => "" as string | null, onServer: () => "" as string | null }));
vi.mock("react", () => ({
  useSyncExternalStore: (subscribe: typeof store.subscribe, read: typeof store.read, onServer: typeof store.onServer) => (Object.assign(store, { subscribe, read, onServer }), read()),
}));

const replaceState = vi.fn();
let page: EventTarget & { location: { href: string; hash: string }; history: { replaceState: typeof replaceState } };

beforeEach(() => {
  const hash = "#first";
  page = Object.assign(new EventTarget(), { location: { href: `https://partners.tallaby.com/invitation${hash}`, hash }, history: { replaceState } });
  vi.stubGlobal("window", page);
});
afterEach(() => {
  vi.unstubAllGlobals();
  replaceState.mockReset();
});

/** The same tab gets another link of the email, as when it is pasted in the address bar. */
const paste = (hash: string) => {
  page.location = { href: `https://partners.tallaby.com/invitation${hash}`, hash };
  page.dispatchEvent(new Event("hashchange"));
};

describe("useHash", () => {
  it("reads what is after the #, and nothing on the server", () => {
    expect(useHash()).toBe("first");
    expect(store.onServer()).toBeNull();
  });

  it("follows a second link pasted in the same tab, and gives the router its address first", () => {
    useHash();
    const seen: unknown[] = [];
    const stop = store.subscribe(() => seen.push([store.read(), replaceState.mock.calls.length]));
    paste("#second");
    expect(seen).toEqual([["second", 1]]);
    expect(replaceState).toHaveBeenCalledWith(null, "", "https://partners.tallaby.com/invitation#second");
    stop();
    paste("#third");
    expect(seen).toHaveLength(1);
    expect(replaceState).toHaveBeenCalledTimes(1);
  });
});
