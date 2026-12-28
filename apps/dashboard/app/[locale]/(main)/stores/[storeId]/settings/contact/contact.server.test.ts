import { beforeEach, describe, expect, it, vi } from "vitest";

const saved = vi.hoisted(() => ({ calls: [] as unknown[] }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: () => {} }));
vi.mock("@/lib/auth/require-seller.server", () => ({ requireSeller: async () => ({ sellerId: "s" }), isAccessError: () => false }));
vi.mock("@/actions/seller", () => ({
  updateSellerProfile: async (input: unknown) => {
    saved.calls.push(input);
    return { success: true };
  },
}));

const { handleUpdateSellerProfile } = await import("./contact.server");

beforeEach(() => {
  saved.calls = [];
});

describe("Store settings › Contact", () => {
  it("clears the phone and the email a seller emptied, instead of saying saved and keeping them", async () => {
    expect(await handleUpdateSellerProfile({ businessName: "Noor", supportEmail: "", supportPhone: "" })).toMatchObject({ success: true });
    expect(saved.calls).toEqual([{ businessName: "Noor", supportEmail: "", supportPhone: "" }]);
  });

  it("saves what was typed", async () => {
    await handleUpdateSellerProfile({ businessName: "Noor", supportEmail: "a@example.test", supportPhone: "01001234567" });
    expect(saved.calls).toEqual([{ businessName: "Noor", supportEmail: "a@example.test", supportPhone: "01001234567" }]);
  });
});
