import { describe, expect, it } from "vitest";
import {
  checkoutCountries,
  isEgyptianCarrierOrder,
  resolveStoreOrderShipping,
  resolveStorefrontShipping,
  rulePaymentMethod,
  zoneSellerFreeDeliveryDiscount,
  type ShippingCartItem,
} from "./store-quote";
import type { StoreShippingSettings, ZoneForQuote } from "./store-zones";
import type { ShippingRule, ShippingRulesSettings } from "./rules.dto";
import type { RuleCartLine } from "./rules.lib";

const settings = (over: Partial<StoreShippingSettings> = {}): StoreShippingSettings => ({
  method: "own",
  handlingDays: 2,
  freeShippingOver: null,
  otherPlaces: "tallaby_rates",
  ...over,
});

const zone = (over: Partial<ZoneForQuote> = {}): ZoneForQuote => ({
  id: "z1",
  nameAr: "القاهرة",
  nameEn: "Cairo",
  places: ["EG/CAIRO"],
  price: 55,
  freeOver: 1000,
  deliveryDaysMin: 1,
  deliveryDaysMax: 3,
  codEnabled: true,
  enabled: true,
  ...over,
});

const items: ShippingCartItem[] = [{ quantity: 1, sellerId: "s1", product: { productType: "physical" } }];
const flagged: ShippingCartItem[] = [{ quantity: 1, sellerId: "s1", product: { productType: "physical", seller: { freeDelivery: true } } }];
const tallabyRate = () => 70;

const base = { settings: settings(), zones: [zone()], items, subtotal: 200, tallabyRate };

describe("resolveStoreOrderShipping", () => {
  const input = { items, subtotal: 200, tallabyRate };
  const tallaby = settings({ method: "tallaby" });

  it("leaves an Egyptian address in EGP to Tallaby's rate table", () => {
    expect(resolveStoreOrderShipping({ settings: tallaby, zones: [], currency: "EGP" }, { ...input, address: { country: "Egypt", state: "Cairo" } })).toBeNull();
  });

  it("refuses what that rate table can't price", () => {
    const cairo = { country: "Egypt", state: "Cairo" };
    expect(resolveStoreOrderShipping({ settings: tallaby, zones: [], currency: "SAR" }, { ...input, address: cairo })).toMatchObject({ kind: "not_covered" });
    expect(resolveStoreOrderShipping({ settings: tallaby, zones: [], currency: "EGP" }, { ...input, address: { country: "Saudi Arabia" } })).toMatchObject({ kind: "not_covered" });
  });
});

describe("resolveStorefrontShipping", () => {
  it("applies the store-wide free delivery to zones without their own free-over", () => {
    const cairo = { country: "Egypt", state: "Cairo" };
    const noZoneOffer = [zone({ freeOver: null })];
    const over = (threshold: number | null, subtotal: number) =>
      resolveStorefrontShipping({ ...base, settings: settings({ freeShippingOver: threshold }), zones: noZoneOffer, subtotal, address: cairo });
    expect(over(null, 5000)).toMatchObject({ shippingCost: 55, free: false });
    expect(over(500, 499.99)).toMatchObject({ shippingCost: 55, free: false });
    expect(over(500, 500)).toMatchObject({ shippingCost: 0, free: true });
    expect(over(0, 1)).toMatchObject({ shippingCost: 0, free: true });
    // The zone's own threshold wins over the store's.
    const zoneWins = resolveStorefrontShipping({ ...base, settings: settings({ freeShippingOver: 0 }), subtotal: 200, address: cairo });
    expect(zoneWins).toMatchObject({ shippingCost: 55, free: false });
    // Tallaby's rates (no zone covers the place) are never made free by the store offer.
    const other = resolveStorefrontShipping({ ...base, settings: settings({ freeShippingOver: 0 }), address: { country: "Egypt", state: "Aswan" } });
    expect(other).toMatchObject({ kind: "tallaby_rates", shippingCost: 70 });
  });

  it("is outside_egypt for a foreign address when the store has nothing abroad", () => {
    expect(resolveStorefrontShipping({ ...base, address: { country: "Saudi Arabia", city: "Riyadh" } })).toMatchObject({ kind: "outside_egypt" });
  });

  const riyadhZone = zone({ id: "sa", places: ["SA/RIYADH"], price: 30, freeOver: null });
  const riyadh = { country: "Saudi Arabia", state: "Riyadh", city: "Riyadh" };
  const jeddah = { country: "Saudi Arabia", state: "Makkah", city: "Jeddah" };

  it("charges the zone for a covered foreign address", () => {
    expect(resolveStorefrontShipping({ ...base, zones: [riyadhZone], address: riyadh, currency: "SAR" })).toMatchObject({
      kind: "zone",
      zoneId: "sa",
      shippingCost: 30,
    });
    // An EGP store can have foreign zones too.
    expect(resolveStorefrontShipping({ ...base, zones: [zone(), riyadhZone], address: riyadh })).toMatchObject({ kind: "zone", zoneId: "sa" });
  });

  it("says not_covered, never Egypt only, for an uncovered address of a store selling abroad", () => {
    expect(resolveStorefrontShipping({ ...base, zones: [riyadhZone], address: jeddah, currency: "SAR" })).toMatchObject({ kind: "not_covered" });
    expect(resolveStorefrontShipping({ ...base, zones: [zone(), riyadhZone], address: jeddah })).toMatchObject({ kind: "not_covered" });
    expect(resolveStorefrontShipping({ ...base, zones: [riyadhZone], address: { country: "Narnia" } })).toEqual({ kind: "not_covered", place: null });
  });

  it("never gives a store in another currency Tallaby's EGP rates", () => {
    const cairo = { country: "Egypt", state: "Cairo" };
    expect(resolveStorefrontShipping({ ...base, zones: [], address: cairo, currency: "SAR" })).toEqual({ kind: "not_covered", place: "EG/CAIRO" });
    expect(resolveStorefrontShipping({ ...base, zones: [], address: riyadh, currency: "SAR" })).toMatchObject({ kind: "not_covered" });
    expect(resolveStorefrontShipping({ ...base, zones: [riyadhZone], address: { country: "Egypt", state: "Aswan" }, currency: "SAR" })).toMatchObject({ kind: "not_covered" });
    // The same address on an EGP store still gets them.
    expect(resolveStorefrontShipping({ ...base, zones: [], address: cairo })).toMatchObject({ kind: "tallaby_rates", shippingCost: 70 });
  });

  it("is outside_egypt for an unrecognised country", () => {
    expect(resolveStorefrontShipping({ ...base, address: { country: "Narnia" } })).toEqual({ kind: "outside_egypt", place: "" });
  });

  it("treats an empty country as Egypt", () => {
    const r = resolveStorefrontShipping({ ...base, address: { country: "", state: "Cairo" } });
    expect(r.kind).toBe("zone");
  });

  it("uses the injected Tallaby rate when the store has no enabled zones", () => {
    const r = resolveStorefrontShipping({ ...base, zones: [zone({ enabled: false })], address: { country: "Egypt", state: "Cairo" } });
    expect(r).toEqual({ kind: "tallaby_rates", shippingCost: 70, place: "EG/CAIRO" });
  });

  it("quotes the matching zone, adding handling days", () => {
    const r = resolveStorefrontShipping({ ...base, address: { country: "Egypt", state: "Cairo" } });
    expect(r).toEqual({
      kind: "zone",
      shippingCost: 55,
      free: false,
      zoneId: "z1",
      zoneName: { ar: "القاهرة", en: "Cairo" },
      place: "EG/CAIRO",
      daysMin: 3,
      daysMax: 5,
      codEnabled: true,
      basePrice: 55,
      rules: [],
      clamped: null,
    });
  });

  it("is free over the zone threshold", () => {
    const r = resolveStorefrontShipping({ ...base, subtotal: 1000, address: { country: "Egypt", state: "Cairo" } });
    expect(r).toMatchObject({ kind: "zone", shippingCost: 0, free: true });
  });

  it("is not_covered for an uncovered place when other places are refused", () => {
    const r = resolveStorefrontShipping({ ...base, settings: settings({ otherPlaces: "refuse" }), address: { country: "Egypt", state: "Aswan" } });
    expect(r).toEqual({ kind: "not_covered", place: "EG/ASWAN" });
  });

  it("falls back to Tallaby rates for an uncovered place by default", () => {
    const r = resolveStorefrontShipping({ ...base, address: { country: "Egypt", state: "Aswan" } });
    expect(r).toEqual({ kind: "tallaby_rates", shippingCost: 70, place: "EG/ASWAN" });
  });
});

describe("zoneSellerFreeDeliveryDiscount", () => {
  const zoneResult = resolveStorefrontShipping({ ...base, address: { country: "Egypt", state: "Cairo" } });

  it("equals the shipping cost for a fully flagged cart", () => {
    expect(zoneSellerFreeDeliveryDiscount(zoneResult, flagged)).toBe(55);
  });

  it("equals the shipping cost when every physical item has product free delivery", () => {
    const freeProducts: ShippingCartItem[] = [
      { quantity: 1, sellerId: "s1", product: { productType: "physical", freeDelivery: true } },
      { quantity: 2, sellerId: "s1", product: { productType: "physical", freeDelivery: true } },
      { quantity: 1, sellerId: "s1", product: { productType: "digital" } },
    ];
    expect(zoneSellerFreeDeliveryDiscount(zoneResult, freeProducts)).toBe(55);
  });

  it("is 0 when only some items have product free delivery", () => {
    const mixed: ShippingCartItem[] = [
      { quantity: 1, sellerId: "s1", product: { productType: "physical", freeDelivery: true } },
      ...items,
    ];
    expect(zoneSellerFreeDeliveryDiscount(zoneResult, mixed)).toBe(0);
  });

  it("is 0 for an unflagged cart and for other kinds", () => {
    expect(zoneSellerFreeDeliveryDiscount(zoneResult, items)).toBe(0);
    expect(zoneSellerFreeDeliveryDiscount({ kind: "tallaby_rates", shippingCost: 70, place: null }, flagged)).toBe(0);
  });
});

describe("checkoutCountries", () => {
  const zones = (...places: string[]) => [zone({ places })];

  it("keeps the plain Egypt form for an EGP store selling in Egypt", () => {
    expect(checkoutCountries("EGP", [])).toBeNull();
    expect(checkoutCountries("EGP", zones("EG/CAIRO"))).toBeNull();
  });

  it("offers Egypt first on an EGP store with a zone abroad", () => {
    expect(checkoutCountries("EGP", zones("SA/RIYADH"))).toEqual({ options: ["EG", "SA"], default: "EG" });
  });

  it("opens a SAR store on Saudi Arabia, and adds only countries its zones reach", () => {
    expect(checkoutCountries("SAR", zones("SA/RIYADH", "AE"))).toEqual({ options: ["SA", "AE"], default: "SA" });
    expect(checkoutCountries("SAR", zones("AE", "SA"))).toEqual({ options: ["SA", "AE"], default: "SA" });
    expect(checkoutCountries("SAR", [])).toEqual({ options: ["SA"], default: "SA" });
    expect(checkoutCountries("USD", zones("FR"))).toEqual({ options: ["FR"], default: "FR" });
  });

  it("ignores switched-off zones", () => {
    expect(checkoutCountries("EGP", [zone({ places: ["SA"], enabled: false })])).toBeNull();
  });
});

describe("isEgyptianCarrierOrder", () => {
  it("takes only an EGP order to an Egyptian address", () => {
    expect(isEgyptianCarrierOrder({ currency: "EGP" }, { country: "Egypt", state: "Cairo" })).toBe(true);
    expect(isEgyptianCarrierOrder({ currency: null }, null)).toBe(true);
    expect(isEgyptianCarrierOrder({ currency: "SAR" }, { country: "Egypt", state: "Cairo" })).toBe(false);
    expect(isEgyptianCarrierOrder({ currency: "EGP" }, { country: "Saudi Arabia", state: "Riyadh" })).toBe(false);
  });
});

describe("store shipping rules in the quote (F-150c)", () => {
  const cairo = { country: "Egypt", state: "Cairo" };
  const noLimits: ShippingRulesSettings = { defaultWeightGrams: 1000, minPrice: null, maxPrice: null };
  const line = (quantity: number): RuleCartLine => ({
    productId: "p1",
    quantity,
    unitPrice: 100,
    categoryChain: [],
    brandId: null,
    weightGrams: null,
    digital: false,
  });
  const addRule = (over: Partial<ShippingRule> = {}): ShippingRule => ({
    id: "r1",
    position: 0,
    enabled: true,
    name: { ar: null, en: null },
    conditions: [{ type: "item_count", min: 5, max: null }],
    action: { type: "add_fixed", amount: 20 },
    stopAfter: false,
    ...over,
  });
  const rules = (list: ShippingRule[], lines: RuleCartLine[], settings = noLimits, paymentMethod: "cod" | "other" | null = null) => ({
    list,
    settings,
    lines,
    paymentMethod,
  });

  it("zero rules keeps today's quote", () => {
    const today = {
      kind: "zone",
      shippingCost: 55,
      free: false,
      zoneId: "z1",
      zoneName: { ar: "القاهرة", en: "Cairo" },
      place: "EG/CAIRO",
      daysMin: 3,
      daysMax: 5,
      codEnabled: true,
    };
    const extra = { basePrice: 55, rules: [], clamped: null };
    expect(resolveStorefrontShipping({ ...base, address: cairo })).toEqual({ ...today, ...extra });
    expect(resolveStorefrontShipping({ ...base, address: cairo, rules: rules([], [line(6)]) })).toEqual({ ...today, ...extra });
  });

  it("rule adds to zone price", () => {
    const r = resolveStorefrontShipping({ ...base, address: cairo, rules: rules([addRule()], [line(6)]) });
    expect(r).toMatchObject({ kind: "zone", shippingCost: 75, free: false, basePrice: 55, rules: [{ ruleId: "r1", deltaPiastres: 2000 }], clamped: null });
    const small = resolveStorefrontShipping({ ...base, address: cairo, rules: rules([addRule()], [line(2)]) });
    expect(small).toMatchObject({ shippingCost: 55, rules: [] });
  });

  it("free_over wins over rules", () => {
    const r = resolveStorefrontShipping({ ...base, subtotal: 1000, address: cairo, rules: rules([addRule()], [line(6)]) });
    expect(r).toMatchObject({ kind: "zone", shippingCost: 0, free: true, basePrice: 55, rules: [], clamped: null });
  });

  it("rules ignored on tallaby_rates", () => {
    const r = resolveStorefrontShipping({ ...base, address: { country: "Egypt", state: "Aswan" }, rules: rules([addRule({ conditions: [] })], [line(6)]) });
    expect(r).toEqual({ kind: "tallaby_rates", shippingCost: 70, place: "EG/ASWAN" });
  });

  it("clamps the zone price to the store limits even with no rules", () => {
    const r = resolveStorefrontShipping({ ...base, address: cairo, rules: rules([], [], { ...noLimits, maxPrice: 40 }) });
    expect(r).toMatchObject({ shippingCost: 40, basePrice: 55, rules: [], clamped: "max" });
  });

  it("a rule-made zero is not free-over", () => {
    const r = resolveStorefrontShipping({ ...base, address: cairo, rules: rules([addRule({ conditions: [], action: { type: "free" } })], [line(1)]) });
    expect(r).toMatchObject({ shippingCost: 0, free: false, rules: [{ ruleId: "r1", deltaPiastres: -5500 }] });
  });

  it("applies a cash on delivery rule only for cash on delivery", () => {
    const cod = addRule({ conditions: [{ type: "payment_cod" }], action: { type: "add_fixed", amount: 10 } });
    const quote = (paymentMethod: "cod" | "other" | null) =>
      resolveStorefrontShipping({ ...base, address: cairo, rules: rules([cod], [line(1)], noLimits, paymentMethod) });
    expect(quote("cod")).toMatchObject({ shippingCost: 65 });
    expect(quote("other")).toMatchObject({ shippingCost: 55 });
    expect(quote(null)).toMatchObject({ shippingCost: 55 });
  });

  it("resolveStoreOrderShipping passes the context's rules through", () => {
    const context = { settings: settings(), zones: [zone()], currency: "EGP", rules: [addRule()], rulesSettings: noLimits };
    const input = { items, subtotal: 200, tallabyRate, address: cairo };
    expect(resolveStoreOrderShipping(context, { ...input, ruleLines: [line(6)], paymentMethod: null })).toMatchObject({ shippingCost: 75 });
    // No context rules: today's quote.
    expect(resolveStoreOrderShipping({ settings: settings(), zones: [zone()], currency: "EGP" }, input)).toMatchObject({ shippingCost: 55, rules: [] });
  });
});

describe("rulePaymentMethod", () => {
  it("maps cash on delivery (also after a wallet part) to cod, others to other, none to null", () => {
    expect(rulePaymentMethod("cash_on_delivery")).toBe("cod");
    expect(rulePaymentMethod("wallet_cash_on_delivery")).toBe("cod");
    expect(rulePaymentMethod("online_payment")).toBe("other");
    expect(rulePaymentMethod("instapay")).toBe("other");
    expect(rulePaymentMethod(null)).toBeNull();
    expect(rulePaymentMethod("")).toBeNull();
  });
});
