import { describe, expect, it } from "vitest";
import { updateTouchesLockedFields } from "./product-page-guard.lib";

describe("updateTouchesLockedFields", () => {
  it("allows renames and SEO", () => {
    expect(updateTouchesLockedFields("product", {})).toBe(false);
  });
  it("allows resending the locked values unchanged", () => {
    expect(updateTouchesLockedFields("product", { slug: "product", showInNav: false })).toBe(false);
    expect(updateTouchesLockedFields("cart", { slug: "template-cart", showInNav: false })).toBe(false);
  });
  it("rejects a new slug", () => {
    expect(updateTouchesLockedFields("product", { slug: "shop" })).toBe(true);
    expect(updateTouchesLockedFields("cart", { slug: "cart" })).toBe(true);
  });
  it("rejects showing it in the menu", () => {
    expect(updateTouchesLockedFields("product", { showInNav: true })).toBe(true);
    expect(updateTouchesLockedFields("blog", { showInNav: true })).toBe(true);
  });
  it("leaves a normal page alone", () => {
    expect(updateTouchesLockedFields("page", { slug: "shop", showInNav: true })).toBe(false);
    expect(updateTouchesLockedFields(null, { slug: "shop" })).toBe(false);
  });
});
