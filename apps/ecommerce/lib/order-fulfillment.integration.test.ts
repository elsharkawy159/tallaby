import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHECKOUT_PAGE_DEFAULTS } from "@workspace/lib/stores/checkout-page";
import { CHECKOUT_FORM_DEFAULTS } from "@workspace/lib/stores/checkout-form";
import { parseStoreFulfillment } from "@workspace/lib/stores/fulfillment-options";
import { createAuthUsers } from "../../../packages/db/src/testing/auth-users";
import type { IsolationWorld } from "../../../packages/lib/src/stores/isolation.fixtures";
import type { StorefrontCheckout } from "./storefront-checkout-form.server";

/**
 * The ways a customer gets a store-website order (ROADMAP.md F-194), checked on
 * the server. Runs against the test database with rows of its own, removed
 * afterwards, and only when TEST_DATABASE_URL is set.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const PLACE = { id: "main", name: "Nasr City shop", address: "12 Abbas El Akkad", note: "10 to 6" };
const COLLECTOR = { placeId: "main", fullName: "Mona Ali", phone: "01112345678" };

describe.skipIf(!TEST_DATABASE_URL)("resolveOrderFulfillment (integration)", { timeout: 60_000 }, () => {
  type Db = typeof import("@workspace/db");
  let db: Db["db"];
  let s: Db;
  let resolve: typeof import("./order-fulfillment.server").resolveOrderFulfillment;
  let w: IsolationWorld;
  const buyer = randomUUID();
  const other = randomUUID();
  const products = { physical: "", digital: "" };
  const addresses = { good: "", noGovernorate: "", others: "" };

  const checkout = (fulfillment: unknown, rules: StorefrontCheckout["addressRules"] = {}): StorefrontCheckout => ({
    storeId: w.a.a1,
    form: CHECKOUT_FORM_DEFAULTS,
    page: CHECKOUT_PAGE_DEFAULTS,
    fulfillment: parseStoreFulfillment({ fulfillment }),
    addressRules: rules,
  });

  async function cart(...kinds: (keyof typeof products)[]) {
    const [row] = await db.insert(s.carts).values({ userId: buyer, currency: "EGP", storeId: w.a.a1, storeSellerId: w.a.sellerId }).returning({ id: s.carts.id });
    await db.insert(s.cartItems).values(kinds.map((kind) => ({ cartId: row!.id, productId: products[kind], sellerId: w.a.sellerId, price: "10.00", quantity: 1 })));
    return row!.id;
  }

  const run = async (kinds: (keyof typeof products)[], store: StorefrontCheckout, input: { address?: string; pickup?: typeof COLLECTOR }) =>
    resolve({ checkout: store, userId: buyer, cartId: await cart(...kinds), shippingAddressId: input.address, pickup: input.pickup });

  beforeAll(async () => {
    s = await import("@workspace/db");
    db = s.db;
    ({ resolveOrderFulfillment: resolve } = await import("./order-fulfillment.server"));
    const { createIsolationWorld } = await import("../../../packages/lib/src/stores/isolation.fixtures");
    w = await createIsolationWorld(db as never);
    await createAuthUsers(buyer, other);
    await db.insert(s.users).values([buyer, other].map((id) => ({ id, isGuest: false, role: "customer" as const })));
    const [category] = await db.select({ id: s.categories.id }).from(s.categories).limit(1);
    for (const productType of ["physical", "digital"] as const) {
      const [row] = await db
        .insert(s.products)
        .values({ sellerId: w.a.sellerId, storeId: w.a.a1, categoryId: category!.id, status: "active", quantity: "10", sku: `of-${randomUUID().slice(0, 8)}`, productType })
        .returning({ id: s.products.id });
      products[productType] = row!.id;
    }
    const address = async (userId: string, state: string) => {
      const [row] = await db
        .insert(s.userAddresses)
        .values({ userId, fullName: "Sara Ahmed", phone: "01012345678", addressLine1: "1 Test Street", city: "", state, country: "Egypt", postalCode: "" })
        .returning({ id: s.userAddresses.id });
      return row!.id;
    };
    addresses.good = await address(buyer, "Cairo");
    addresses.noGovernorate = await address(buyer, "");
    addresses.others = await address(other, "Cairo");
  }, 120_000);

  afterAll(async () => {
    const { inArray } = s;
    const people = [buyer, other];
    await db.delete(s.carts).where(inArray(s.carts.userId, people));
    await db.delete(s.products).where(inArray(s.products.id, Object.values(products).filter(Boolean)));
    await db.delete(s.userAddresses).where(inArray(s.userAddresses.userId, people));
    await db.delete(s.users).where(inArray(s.users.id, people));
    await w?.cleanup();
  });

  it("delivers as before when the seller changed nothing", async () => {
    expect(await run(["physical"], checkout(undefined), { address: addresses.good })).toEqual({
      ok: true, deliveryMethod: "delivery", shippingAddressId: addresses.good, pickup: null,
    });
    expect(await run(["physical"], checkout(undefined), { pickup: COLLECTOR })).toEqual({ ok: false, error: "pickupUnavailable" });
  });

  it("asks for the governorate again when a saved address lacks it, unless the store hid it", async () => {
    expect(await run(["physical"], checkout(undefined), { address: addresses.noGovernorate })).toEqual({ ok: false, error: "simpleForm.errors.governorate" });
    expect(await run(["physical"], checkout(undefined, { governorateHidden: true }), { address: addresses.noGovernorate })).toMatchObject({ ok: true });
  });

  it("collects from the store's own place, on a row that isn't a saved address", async () => {
    const store = checkout({ pickup: { enabled: true, places: [PLACE] } });
    const result = await run(["physical", "digital"], store, { pickup: COLLECTOR });
    expect(result).toMatchObject({ ok: true, deliveryMethod: "pickup", pickup: { name: PLACE.name, address: PLACE.address, note: PLACE.note } });
    const id = result.ok ? result.shippingAddressId! : "";
    const row = await db.query.userAddresses.findFirst({ where: s.eq(s.userAddresses.id, id) });
    expect(row).toMatchObject({ userId: buyer, isPickup: true, fullName: "Mona Ali", addressLine1: PLACE.address });
    expect(await run(["physical"], store, { pickup: { ...COLLECTOR, placeId: "elsewhere" } })).toEqual({ ok: false, error: "pickupUnavailable" });
    expect(await run(["physical"], store, { pickup: { ...COLLECTOR, phone: "123" } })).toEqual({ ok: false, error: "simpleForm.errors.phone" });
  });

  it("refuses what the store switched off", async () => {
    const pickupOnly = checkout({ delivery: false, digital: false, pickup: { enabled: true, places: [PLACE] } });
    expect(await run(["physical"], pickupOnly, { address: addresses.good })).toEqual({ ok: false, error: "deliveryUnavailable" });
    expect(await run(["digital"], pickupOnly, {})).toEqual({ ok: false, error: "digitalUnavailable" });
    expect(await run(["digital"], checkout({ delivery: false, pickup: { enabled: false } }), {})).toMatchObject({ ok: true });
  });

  it("never reads another customer's address or cart", async () => {
    // An address that isn't theirs counts as missing; placeOrderFromCart refuses it.
    const result = await resolve({ checkout: checkout(undefined), userId: other, cartId: await cart("digital"), shippingAddressId: undefined, pickup: undefined });
    expect(result).toEqual({ ok: true, deliveryMethod: "delivery", shippingAddressId: undefined, pickup: null });
  });
});
