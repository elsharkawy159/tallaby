import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Checkout shipping display (store shipping spec §6.5): the summary must show
 * what placeOrderFromCart bills. The store's zones are mocked here; the order
 * side is covered by
 * packages/lib/src/orders/place-order-storefront-shipping.integration.test.ts.
 */
const STORE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const mocks = vi.hoisted(() => ({ context: vi.fn(), ruleLines: vi.fn() }));
vi.mock("@workspace/lib/stores/server", () => ({ getStorefrontShippingContext: mocks.context }));
vi.mock("@workspace/lib/shipping/rule-cart/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@workspace/lib/shipping/rule-cart/server")>()),
  loadRuleCartLines: mocks.ruleLines,
}));

const { getCheckoutShipping, getStorefrontDeliveryEstimate } = await import("./shipping.server");
const { buildSummaryWithCoupon, calculateCouponDiscount } = await import("./coupon-utils");
type CouponData = import("./coupon-utils").CouponData;

const scope = { storeId: STORE, sellerId: "s1" } as Parameters<typeof getCheckoutShipping>[2];
const cairo = { country: "Egypt", state: "Cairo", city: "Nasr City" };

const physical = (price: string, over: { freeDelivery?: boolean } = {}) => ({
  quantity: 1,
  price,
  sellerId: "s1",
  product: { productType: "physical", sellerId: "s1", seller: { freeDelivery: over.freeDelivery ?? false } },
});
const digital = (price: string) => ({ quantity: 1, price, sellerId: "s1", product: { productType: "digital", sellerId: "s1" } });

const zoneContext = {
  settings: { method: "own", handlingDays: 1, freeShippingOver: null, otherPlaces: "refuse" },
  zones: [
    {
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
    },
  ],
  currency: "EGP",
  rules: [] as unknown[],
  rulesSettings: { defaultWeightGrams: 1000, minPrice: null, maxPrice: null },
};

const freeShippingCoupon: CouponData = {
  id: "c1",
  sellerId: null,
  code: "FREESHIP",
  name: "Free shipping",
  description: null,
  discountType: "free_shipping",
  discountValue: "0",
  minimumPurchase: null,
  maximumDiscount: null,
  isActive: true,
  isOneTimeUse: false,
  usageLimit: null,
  usageCount: 0,
  perUserLimit: null,
  applicableTo: null,
  excludeItems: null,
  startsAt: "2026-01-01",
  expiresAt: "2027-01-01",
};

/** The base summary the checkout actions build from getCheckoutShipping. */
function baseSummary(subtotal: number, shipping: Awaited<ReturnType<typeof getCheckoutShipping>>) {
  return {
    subtotal,
    tax: 0,
    shippingCost: shipping.shippingCost,
    total: subtotal + (shipping.shippingCost ?? 0),
    itemCount: 1,
    sellerFreeDeliveryDiscount: shipping.sellerFreeDeliveryDiscount,
    storeShipping: shipping.storeShipping,
  };
}

beforeEach(() => {
  mocks.context.mockReset();
  mocks.context.mockResolvedValue(zoneContext);
  mocks.ruleLines.mockReset();
  mocks.ruleLines.mockResolvedValue([]);
});

describe("getCheckoutShipping on a store website", () => {
  it("does not run the zone quote for a digital-only cart", async () => {
    // "refuse" would give not_covered for any address if the quote ran.
    const result = await getCheckoutShipping([digital("100.00")], { country: "Egypt", state: "Aswan" }, scope);
    expect(mocks.context).not.toHaveBeenCalled();
    expect(result.storeShipping).toBeNull();
    expect(result.shippingCost).not.toBeNull();
  });

  it("prices a zone order and applies no Tallaby cart threshold", async () => {
    const items = [physical("900.00")];
    const shipping = await getCheckoutShipping(items, cairo, scope);
    expect(shipping).toMatchObject({ shippingCost: 55, sellerFreeDeliveryDiscount: 0, storeShipping: { kind: "zone" } });
    const summary = buildSummaryWithCoupon(baseSummary(900, shipping), null, null);
    // placeOrderFromCart: threshold is 0 on a zone order, so 55 is billed.
    expect(summary.shippingDiscount).toBe(0);
    expect(summary.totalAfterDiscount).toBe(955);
  });

  it("matches placeOrderFromCart for a free-shipping coupon on a zone order", async () => {
    const items = [physical("200.00")];
    const shipping = await getCheckoutShipping(items, cairo, scope);
    const calc = calculateCouponDiscount(
      freeShippingCoupon,
      [{ id: "i1", productId: "p1", sellerId: "s1", quantity: 1, price: "200.00" }],
      shipping.shippingCost ?? 0,
      true,
    );
    const summary = buildSummaryWithCoupon(baseSummary(200, shipping), freeShippingCoupon, calc);
    // placeOrderFromCart: shippingDiscount = max(threshold 0, seller 0, shippingCost 55)
    // = 55; merchandise discount 0; total = 200 + 55 − 55.
    expect(summary.shippingCost).toBe(55);
    expect(summary.discountAmount).toBe(0);
    expect(summary.shippingDiscount).toBe(55);
    expect(summary.totalAfterDiscount).toBe(200);
  });

  it("waives the zone price with the store's own free delivery coupon, and refuses it elsewhere (F-150g)", async () => {
    const items = [physical("200.00")];
    const shipping = await getCheckoutShipping(items, cairo, scope);
    const storeCoupon: CouponData = { ...freeShippingCoupon, sellerId: "s1" };
    const lines = [{ id: "i1", productId: "p1", sellerId: "s1", quantity: 1, price: "200.00" }];
    // validateCoupon passes isGlobalShipping = false only on the coupon seller's own store.
    const own = calculateCouponDiscount(storeCoupon, lines, shipping.shippingCost ?? 0, false);
    expect(own.error).toBeUndefined();
    const summary = buildSummaryWithCoupon(baseSummary(200, shipping), storeCoupon, own);
    expect(summary.shippingDiscount).toBe(55);
    expect(summary.totalAfterDiscount).toBe(200);
    expect(summary.discounts).toEqual([expect.objectContaining({ type: "free_shipping_coupon", amount: "55.00" })]);
    expect(calculateCouponDiscount(storeCoupon, lines, 55, true).error).toBe("sellerCouponGlobalShipping");
  });

  it("waives the whole zone price for a seller with free delivery", async () => {
    const items = [physical("200.00", { freeDelivery: true })];
    const shipping = await getCheckoutShipping(items, cairo, scope);
    expect(shipping.shippingCost).toBe(55);
    expect(shipping.sellerFreeDeliveryDiscount).toBe(55);
    const summary = buildSummaryWithCoupon(baseSummary(200, shipping), null, null);
    expect(summary.shippingDiscount).toBe(55);
    expect(summary.totalAfterDiscount).toBe(200);
  });

  it("waives the zone price when every product has free delivery", async () => {
    const free = (price: string) => {
      const item = physical(price);
      return { ...item, product: { ...item.product, freeDelivery: true } };
    };
    const shipping = await getCheckoutShipping([free("120.00"), free("80.00")], cairo, scope);
    expect(shipping.shippingCost).toBe(55);
    expect(shipping.sellerFreeDeliveryDiscount).toBe(55);

    const mixed = await getCheckoutShipping([free("120.00"), physical("80.00")], cairo, scope);
    expect(mixed.sellerFreeDeliveryDiscount).toBe(0);
  });

  it("reports a refused place with no price", async () => {
    const shipping = await getCheckoutShipping([physical("200.00")], { country: "Egypt", state: "Aswan" }, scope);
    expect(shipping).toEqual({ shippingCost: null, sellerFreeDeliveryDiscount: 0, storeShipping: { kind: "not_covered" }, addressPlace: "EG/ASWAN" });
  });
});

describe("store shipping rules at checkout (F-150c)", () => {
  const P1 = "11111111-1111-4111-8111-111111111111";
  const line = { productId: P1, variant: null, ...physical("100.00") };
  const rule = (conditions: unknown[], amount: number) => ({
    id: "r1",
    position: 0,
    enabled: true,
    name: { ar: null, en: null },
    conditions,
    action: { type: "add_fixed", amount },
    stopAfter: false,
  });
  const ruleLine = (quantity: number) => ({
    productId: P1,
    quantity,
    unitPrice: 100,
    categoryChain: [],
    brandId: null,
    weightGrams: null,
    digital: false,
  });

  it("does not read the cart for rules when the store has none", async () => {
    const shipping = await getCheckoutShipping([line], cairo, scope);
    expect(mocks.ruleLines).not.toHaveBeenCalled();
    expect(shipping).toMatchObject({ shippingCost: 55, storeShipping: { kind: "zone", codRule: false } });
  });

  it("adds a matching rule to the zone price, reading the cart's own lines", async () => {
    mocks.context.mockResolvedValue({ ...zoneContext, rules: [rule([{ type: "item_count", min: 5, max: null }], 20)] });
    mocks.ruleLines.mockResolvedValue([ruleLine(6)]);
    const shipping = await getCheckoutShipping([{ ...line, quantity: 6 }], cairo, scope);
    expect(shipping.shippingCost).toBe(75);
    expect(mocks.ruleLines).toHaveBeenCalledWith(STORE, [{ productId: P1, variantId: null, quantity: 6, unitPrice: 100 }]);
  });

  it("applies a cash on delivery rule only for the chosen cash on delivery", async () => {
    mocks.context.mockResolvedValue({ ...zoneContext, rules: [rule([{ type: "payment_cod" }], 10)] });
    mocks.ruleLines.mockResolvedValue([ruleLine(1)]);
    const cod = await getCheckoutShipping([line], cairo, scope, { paymentMethod: "cash_on_delivery" });
    expect(cod).toMatchObject({ shippingCost: 65, storeShipping: { codRule: true } });
    expect((await getCheckoutShipping([line], cairo, scope, { paymentMethod: "online_payment" })).shippingCost).toBe(55);
    // No method chosen yet: no cash on delivery charge.
    expect((await getCheckoutShipping([line], cairo, scope)).shippingCost).toBe(55);
  });
});

describe("getStorefrontDeliveryEstimate on the cart page (F-150)", () => {
  const P1 = "11111111-1111-4111-8111-111111111111";
  const zone = (id: string, price: number, freeOver: number | null = null) => ({
    ...zoneContext.zones[0]!,
    id,
    places: [`EG/${id.toUpperCase()}`],
    price,
    freeOver,
  });
  const addRule = (conditions: unknown[], amount: number) => ({
    id: "r1",
    position: 0,
    enabled: true,
    name: { ar: null, en: null },
    conditions,
    action: { type: "add_fixed", amount },
    stopAfter: false,
  });
  const ruleLine = (quantity: number) => ({
    productId: P1,
    quantity,
    unitPrice: 10,
    categoryChain: [],
    brandId: null,
    weightGrams: null,
    digital: false,
  });
  const line = (quantity: number, price = "10.00") => ({ productId: P1, variant: null, ...physical(price), quantity });

  it("is the lowest zone price with the rules applied", async () => {
    mocks.context.mockResolvedValue({
      ...zoneContext,
      zones: [zone("z50", 50), zone("z30", 30)],
      rules: [addRule([{ type: "item_count", min: 5, max: null }], 20)],
    });
    mocks.ruleLines.mockResolvedValue([ruleLine(6)]);
    expect(await getStorefrontDeliveryEstimate(STORE, [line(6)])).toEqual({ fromPrice: 50, free: false });
    expect(mocks.context).toHaveBeenCalledTimes(1);
    expect(mocks.ruleLines).toHaveBeenCalledTimes(1);
    expect(mocks.ruleLines).toHaveBeenCalledWith(STORE, [{ productId: P1, variantId: null, quantity: 6, unitPrice: 10 }]);
  });

  it("is free when the cart reaches a zone's free-over", async () => {
    mocks.context.mockResolvedValue({
      ...zoneContext,
      zones: [zone("z50", 50), zone("z30", 30, 100)],
      rules: [addRule([], 20)],
    });
    mocks.ruleLines.mockResolvedValue([ruleLine(2)]);
    expect(await getStorefrontDeliveryEstimate(STORE, [line(2, "60.00")])).toEqual({ fromPrice: 0, free: true });
  });

  it("is null when the store has no zones, uses Tallaby shipping, or the cart ships nothing", async () => {
    mocks.context.mockResolvedValue({ ...zoneContext, zones: [] });
    expect(await getStorefrontDeliveryEstimate(STORE, [line(1)])).toBeNull();

    mocks.context.mockResolvedValue({ ...zoneContext, settings: { ...zoneContext.settings, method: "tallaby" } });
    expect(await getStorefrontDeliveryEstimate(STORE, [line(1)])).toBeNull();

    mocks.context.mockClear();
    expect(await getStorefrontDeliveryEstimate(STORE, [digital("100.00")])).toBeNull();
    expect(mocks.context).not.toHaveBeenCalled();
  });

  it("does not charge a cash on delivery rule and skips the cart read without rules", async () => {
    mocks.context.mockResolvedValue({ ...zoneContext, rules: [addRule([{ type: "payment_cod" }], 10)] });
    mocks.ruleLines.mockResolvedValue([ruleLine(1)]);
    expect(await getStorefrontDeliveryEstimate(STORE, [line(1)])).toEqual({ fromPrice: 55, free: false });

    mocks.ruleLines.mockClear();
    mocks.context.mockResolvedValue(zoneContext);
    expect(await getStorefrontDeliveryEstimate(STORE, [line(1)])).toEqual({ fromPrice: 55, free: false });
    expect(mocks.ruleLines).not.toHaveBeenCalled();
  });

  it("is free when the seller delivers every item free", async () => {
    const item = { ...line(1), product: { ...physical("10.00").product, freeDelivery: true } };
    expect(await getStorefrontDeliveryEstimate(STORE, [item])).toEqual({ fromPrice: 0, free: true });
  });
});
