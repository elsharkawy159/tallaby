import { describe, expect, it } from "vitest";
import { BUILT_IN_APPS } from "@workspace/apps";
import { MARKETING_TOOLS, isSwitchableTool, marketingToolCards, type MarketingToolStates } from "./marketing-tools.lib";

const OFF: MarketingToolStates = {
  crossSell: false,
  downsell: false,
  quantityOffers: false,
  automaticDiscounts: false,
  freeDelivery: false,
  salesPopup: false,
  countdownBar: false,
  trustBadges: false,
  sizeChart: false,
};

describe("Marketing tools (F-193)", () => {
  it("lists every built-in tool, each opening its own page", () => {
    const ids = MARKETING_TOOLS.map((tool) => tool.appId as string);
    for (const id of BUILT_IN_APPS.tools) expect(ids).toContain(id);
    const hrefs = Object.fromEntries(marketingToolCards("s1", OFF).map((card) => [card.key, card.href]));
    expect(hrefs).toMatchObject({
      crossSell: "/stores/s1/marketing/tools/cross-sell",
      automaticDiscounts: "/stores/s1/marketing/discounts",
      freeDelivery: "/stores/s1/settings/delivery#free-shipping",
    });
    for (const href of Object.values(hrefs)) expect(href).toMatch(/^\/stores\/s1\//);
  });

  it("shows what is on, and no state for tools with nothing to turn off", () => {
    const cards = marketingToolCards("s1", { ...OFF, downsell: true, freeDelivery: true });
    expect(cards.filter((card) => card.on).map((card) => card.key)).toEqual(["downsell", "freeDelivery"]);
    expect(cards.filter((card) => card.on === null).map((card) => card.key)).toEqual(["bundles", "qrCodes"]);
  });

  it("switches only the tools with a store-wide switch", () => {
    for (const key of ["crossSell", "quantityOffers", "sizeChart"]) expect(isSwitchableTool(key), key).toBe(true);
    for (const key of ["bundles", "qrCodes", "freeDelivery", "toString", null]) expect(isSwitchableTool(key), String(key)).toBe(false);
  });
});
