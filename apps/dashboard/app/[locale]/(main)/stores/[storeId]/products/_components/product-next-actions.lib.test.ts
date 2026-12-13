import { describe, expect, it } from "vitest";
import { productNextActions } from "./product-next-actions.lib";

const S = "44444444-4444-4444-8444-444444444444";
const OTHER = "55555555-5555-4555-8555-555555555555";

describe("productNextActions", () => {
  it("always offers to add another product in the same store", () => {
    expect(productNextActions(S, null)).toEqual({ addHref: `/stores/${S}/products/add`, deliveryHref: null });
  });

  it("offers delivery prices while they are this store's next setup step", () => {
    const next = { done: false, key: "delivery", href: `/stores/${S}/settings/delivery` } as const;
    expect(productNextActions(S, next).deliveryHref).toBe(`/stores/${S}/settings/delivery`);
  });

  it("leaves delivery out when it is done, not next, or for another store", () => {
    expect(productNextActions(S, { done: true }).deliveryHref).toBeNull();
    expect(productNextActions(S, { done: false, key: "theme", href: `/stores/${S}/website/templates` }).deliveryHref).toBeNull();
    expect(productNextActions(S, { done: false, key: "delivery", href: `/stores/${OTHER}/settings/delivery` }).deliveryHref).toBeNull();
  });
});
