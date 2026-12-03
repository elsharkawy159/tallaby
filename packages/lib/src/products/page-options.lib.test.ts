import { describe, expect, it } from "vitest";
import {
  PAGE_OPTIONS_DEFAULTS,
  buyButtonLabel,
  buysWithoutCart,
  countdownDeadline,
  parseProductPageOptions,
  productPageOptionsSchema,
  shownStock,
} from "./page-options.lib";

const options = (over: Partial<typeof PAGE_OPTIONS_DEFAULTS> = {}) => ({ ...PAGE_OPTIONS_DEFAULTS, ...over });

describe("product page options", () => {
  it("starts with everything off and the owner's numbers", () => {
    expect(PAGE_OPTIONS_DEFAULTS).toEqual({
      buyLabelAr: "", buyLabelEn: "", stickyBuy: false, buyOnPage: false,
      liveViewsMin: 20, liveViewsMax: 70, fakeStock: false, fakeStockCount: 5,
      countdown: false, countdownHours: 1, hideHeader: false, hideStock: false,
    });
  });

  it("changes nothing for a product that never saved them", () => {
    expect(parseProductPageOptions(null)).toBeNull();
    expect(parseProductPageOptions("x")).toBeNull();
    expect(buyButtonLabel(null, "ar")).toBeUndefined();
    expect(shownStock(null, 10)).toBeNull();
    expect(buysWithoutCart({ pageOptions: null })).toBe(false);
  });

  it("refuses a maximum under the minimum and numbers out of range", () => {
    expect(productPageOptionsSchema.safeParse(options({ liveViewsMin: 80 })).success).toBe(false);
    expect(productPageOptionsSchema.safeParse(options({ fakeStockCount: 0 })).success).toBe(false);
    expect(productPageOptionsSchema.safeParse(options({ countdownHours: 73 })).success).toBe(false);
    expect(productPageOptionsSchema.safeParse(options({ buyLabelAr: "ا".repeat(41) })).success).toBe(false);
  });

  it("picks the button text of the shown language, else the other", () => {
    expect(buyButtonLabel(options({ buyLabelAr: "اطلب الآن", buyLabelEn: "Order now" }), "en")).toBe("Order now");
    expect(buyButtonLabel(options({ buyLabelAr: "اطلب الآن" }), "en")).toBe("اطلب الآن");
  });

  it("skips the cart for either switch", () => {
    expect(buysWithoutCart({ directCheckout: true })).toBe(true);
    expect(buysWithoutCart({ directCheckout: false, pageOptions: options({ buyOnPage: true }) })).toBe(true);
  });

  it("never shows more stock than is left, nor any when sold out", () => {
    expect(shownStock(options({ fakeStock: true }), 100)).toBe(5);
    expect(shownStock(options({ fakeStock: true }), 2)).toBe(2);
    expect(shownStock(options({ fakeStock: true }), 0)).toBeNull();
    expect(shownStock(options(), 100)).toBeNull();
  });

  it("keeps a visitor's countdown until it ends, then starts another", () => {
    const now = 1_000_000_000;
    const hour = 3_600_000;
    expect(countdownDeadline(null, 1, now)).toBe(now + hour);
    expect(countdownDeadline(String(now + 500), 1, now)).toBe(now + 500);
    expect(countdownDeadline(String(now - 1), 1, now)).toBe(now + hour);
    expect(countdownDeadline(String(now + 5 * hour), 1, now)).toBe(now + hour);
    expect(countdownDeadline("abc", 2, now)).toBe(now + 2 * hour);
  });
});
