import { describe, expect, it } from "vitest";
import { hiddenOn } from "./places.lib";

describe("pages without the chat", () => {
  it("are the cart, the checkout and payment, in both languages", () => {
    for (const path of ["/cart", "/ar/cart/", "/shopping-cart", "/checkout", "/checkouts/c/123", "/checkout.php", "/order-received/55", "/order/thank-you", "/pay", "/%D8%A7%D9%84%D8%B3%D9%84%D8%A9", "/إتمام-الطلب"]) expect(hiddenOn(path, []), path).toBe(true);
  });
  it("are not a product or page that only sounds like one", () => {
    for (const path of ["/", "/products/cartier-watch", "/collections/picnic-baskets", "/payday-sale", "/pages/payment-methods", "/%E0%A4%A"]) expect(hiddenOn(path, []), path).toBe(false);
  });
  it("include the seller's own, with everything under them", () => {
    expect([hiddenOn("/blog", ["/blog/"]), hiddenOn("/blog/a", ["/blog"]), hiddenOn("/blogger", ["/blog"]), hiddenOn("/", ["/"]), hiddenOn("/a", ["/"])]).toEqual([true, true, false, true, false]);
  });
});
