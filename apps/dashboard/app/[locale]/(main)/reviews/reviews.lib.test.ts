import { describe, expect, it } from "vitest";
import { reviewRows } from "./reviews.lib";

const t = (key: string) => key;
const review = (user: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id: "r1", createdAt: "2026-12-27", rating: 5, user, product: {}, ...extra });
const row = (user: Record<string, unknown>, showEmails = true, extra = {}) => reviewRows([review(user, extra)], { t, locale: "ar", showEmails })[0]!;

describe("reviewRows", () => {
  it("shows a shopper's name and email", () => {
    expect(row({ fullName: "Sara", email: "sara@example.com" })).toMatchObject({ customerName: "Sara", customerEmail: "sara@example.com" });
  });

  it("never shows a guest's made-up address, as an email or as a name", () => {
    expect(row({ email: "guest_1234@temp.local" })).toMatchObject({ customerName: "customer", customerEmail: null });
    expect(row({ email: "guest_1234@temp.local" }, true, { reviewerName: "Mona" }).customerName).toBe("Mona");
  });

  it("hides emails from staff who may not see customers", () => {
    expect(row({ fullName: "Sara", email: "sara@example.com" }, false)).toMatchObject({ customerName: "Sara", customerEmail: null });
    expect(row({ email: "sara@example.com" }, false).customerName).toBe("customer");
  });
});
