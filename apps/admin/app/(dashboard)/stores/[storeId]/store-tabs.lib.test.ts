import { describe, expect, it } from "vitest";
import { STORE_TABS, STORE_TAB_LABELS, storeTab, tabForHash } from "./store-tabs.lib";

describe("store page tabs", () => {
  it("opens every address the one-page version had", () => {
    for (const tab of ["overview", "website", "catalog", "commerce", "integrations", "content", "audit"]) {
      expect(storeTab(tab)).toEqual({ tab, anchor: null });
    }
    for (const part of ["forms", "blog", "media"]) expect(storeTab(part)).toEqual({ tab: "content", anchor: part });
  });

  it("opens the overview for anything else", () => {
    for (const value of [undefined, "", "nope", "constructor", []]) expect(storeTab(value)).toEqual({ tab: "overview", anchor: null });
    expect(storeTab(["website", "audit"]).tab).toBe("website");
  });

  it("sends an old section link to its tab, once", () => {
    expect(tabForHash("#integrations", "overview")).toBe("integrations");
    expect(tabForHash("#media", "overview")).toBe("media");
    expect(tabForHash("#website-settings", "website")).toBe("website-settings");
    expect(storeTab("website-settings").tab).toBe("settings");
    expect(tabForHash("#website", "website")).toBeNull();
    expect(tabForHash("#media", "content")).toBeNull();
    for (const hash of ["", "#", "#radix-1"]) expect(tabForHash(hash, "overview")).toBeNull();
  });

  it("labels every tab", () => {
    expect(Object.keys(STORE_TAB_LABELS)).toEqual([...STORE_TABS]);
  });
});
