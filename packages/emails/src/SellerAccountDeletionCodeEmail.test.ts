import { render } from "@react-email/components";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { SellerAccountDeletionCodeEmail, sellerAccountDeletionCodeSubject } from "./SellerAccountDeletionCodeEmail.js";

describe("seller account deletion code email", () => {
  it("shows the code and how long it works, in Arabic by default", async () => {
    const out = await render(createElement(SellerAccountDeletionCodeEmail, { code: "048213", minutes: 10 }));
    expect(out).toMatch(/<html[^>]*dir="rtl"/);
    expect(out).toContain("048213");
    expect(out).toContain("10 دقائق");
  });

  it("has a subject per language", () => {
    expect(sellerAccountDeletionCodeSubject()).toBe("رمز حذف حسابك في طلبي");
    expect(sellerAccountDeletionCodeSubject("en")).toBe("Your Tallaby account deletion code");
  });
});
