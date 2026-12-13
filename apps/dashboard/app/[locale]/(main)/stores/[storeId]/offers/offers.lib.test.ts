import { describe, expect, it } from "vitest";
import { offerTools } from "./offers.lib";

const S = "11111111-1111-4111-8111-111111111111";

describe("offerTools", () => {
  const tools = offerTools(S, { crossSell: true, downsell: false, salesPopup: true });

  it("lists the offer tools in the approved order", () => {
    expect(tools.map((tool) => tool.key)).toEqual(["crossSell", "downsell", "quantityOffers", "bundles", "salesPopup", "freeShipping"]);
  });

  it("opens each tool's own settings, in this store", () => {
    expect(Object.fromEntries(tools.map((tool) => [tool.key, tool.href]))).toEqual({
      crossSell: `/stores/${S}/apps/cross-sell/settings`,
      downsell: `/stores/${S}/apps/downsell/settings`,
      quantityOffers: `/stores/${S}/products`,
      bundles: `/stores/${S}/products?tab=bundles`,
      salesPopup: `/stores/${S}/apps/sales-popup/settings`,
      freeShipping: `/stores/${S}/settings/delivery#free-shipping`,
    });
  });

  it("shows on/off only for tools with a store-wide switch", () => {
    expect(Object.fromEntries(tools.map((tool) => [tool.key, tool.on]))).toEqual({
      crossSell: true,
      downsell: false,
      quantityOffers: null,
      bundles: null,
      salesPopup: true,
      freeShipping: null,
    });
  });
});
