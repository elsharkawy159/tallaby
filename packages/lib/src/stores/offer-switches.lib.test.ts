import { describe, expect, it } from "vitest";
import { parseStoreOfferSwitches } from "./offer-switches.lib";

const ON = { quantityOffers: true, automaticDiscounts: true };

describe("parseStoreOfferSwitches (F-193)", () => {
  it("keeps every tool on for a store that never saved a switch", () => {
    for (const settings of [null, undefined, {}, "x", { offerSwitches: null }, { offerSwitches: {} }]) expect(parseStoreOfferSwitches(settings)).toEqual(ON);
  });

  it("turns off only the tool saved as false", () => {
    expect(parseStoreOfferSwitches({ offerSwitches: { quantityOffers: false } })).toEqual({ ...ON, quantityOffers: false });
    expect(parseStoreOfferSwitches({ offerSwitches: { automaticDiscounts: false, quantityOffers: true } })).toEqual({ ...ON, automaticDiscounts: false });
  });

  it("ignores anything that isn't exactly false", () => {
    expect(parseStoreOfferSwitches({ offerSwitches: { quantityOffers: 0, automaticDiscounts: "false" } })).toEqual(ON);
  });
});
