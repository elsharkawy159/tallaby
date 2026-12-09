import { describe, expect, it } from "vitest";
import type { SouqAdminProductState } from "@workspace/lib/souq/admin/server";
import { souqProductStateLabel } from "./souq-admin.lib";

const state = (overrides: Partial<SouqAdminProductState> = {}): SouqAdminProductState => ({
  available: true,
  sellerId: "s",
  storeId: "t",
  hiddenBy: null,
  store: "listed",
  blocker: null,
  listed: true,
  ...overrides,
});

describe("souqProductStateLabel", () => {
  it("names the first reason a product is off Souq", () => {
    expect(souqProductStateLabel(state())).toEqual({ label: "Listed on Tallaby Souq", tone: "listed" });
    expect(souqProductStateLabel(state({ hiddenBy: "admin", blocker: "photo" })).label).toBe("Hidden by Tallaby");
    expect(souqProductStateLabel(state({ hiddenBy: "seller" })).label).toBe("Hidden by the seller");
    expect(souqProductStateLabel(state({ blocker: "trashed", store: "not_published" })).label).toContain("Trash");
    expect(souqProductStateLabel(state({ store: "not_published" })).label).toContain("not published");
    expect(souqProductStateLabel(state({ store: "hidden_by_admin" })).label).toBe("Store hidden by Tallaby");
    expect(souqProductStateLabel(state({ blocker: "adult" })).label).toContain("content filter");
    expect(souqProductStateLabel(state({ blocker: "restricted", store: "adult_content" })).label).toContain("alcohol");
    expect(souqProductStateLabel(state({ store: "adult_content" })).label).toContain("mostly adult");
  });
});
