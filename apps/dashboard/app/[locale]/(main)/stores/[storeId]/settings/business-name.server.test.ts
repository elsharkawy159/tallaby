import { beforeEach, describe, expect, it, vi } from "vitest";

const saved = vi.hoisted(() => ({ calls: [] as unknown[] }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: () => {} }));
vi.mock("@/lib/auth/require-seller.server", () => ({ requireSeller: async () => ({ sellerId: "s" }), isAccessError: () => false }));
vi.mock("@/actions/seller", () => ({
  updateSellerProfile: async (input: unknown) => {
    saved.calls.push(input);
    return { success: true };
  },
}));

const { saveBusinessName } = await import("./business-name.server");

beforeEach(() => {
  saved.calls = [];
});

describe("Store settings › General › business name", () => {
  it("saves only the trimmed name, never the email or phone (the main store's contact owns them)", async () => {
    expect(await saveBusinessName("  Noor Trading ")).toEqual({ success: true });
    expect(saved.calls).toEqual([{ businessName: "Noor Trading" }]);
  });

  it("refuses an empty name or anything that is not text, and saves nothing", async () => {
    for (const input of ["", "   ", null, { businessName: "Noor" }]) expect(await saveBusinessName(input)).toEqual({ success: false, error: "invalidInput" });
    expect(saved.calls).toEqual([]);
  });
});
