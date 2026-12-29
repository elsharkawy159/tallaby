import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OTHER_STORE, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Store settings, delivery, SEO and social links for staff (F-09d part 4):
 * a manager of a shared store (store.settings) saves them in the OWNER's
 * account; the orders, products and website roles, a member of another store
 * and a removed member are refused, and the owner is unchanged. Payment
 * methods, Tallaby Pay and Staff stay owner only, for every role.
 */

let world: World = defaultWorld();

// Every library write resolves as a success, so a refusal can only come from the guard.
const { lib, recorder, chain } = vi.hoisted(() => {
  const lib = { calls: [] as { fn: string; args: unknown[] }[] };
  const recorder = (names: string[], result: () => unknown = () => ({ success: true, data: {} })) =>
    Object.fromEntries(
      names.map((name) => [
        name,
        vi.fn(async (...args: unknown[]) => {
          lib.calls.push({ fn: name, args });
          return result();
        }),
      ]),
    );
  // A chainable stand-in for drizzle: db.update(x).set(y).where(z) resolves to no rows.
  const chain: unknown = new Proxy(function () {}, {
    get: (_t, key) => (key === "then" ? (resolve: (v: unknown) => void) => resolve([]) : chain),
    apply: () => chain,
  });
  return { lib, recorder, chain };
});
vi.mock("@workspace/db", () => ({
  db: new Proxy({}, { get: (_t, key) => (key === "transaction" ? async (fn: (tx: unknown) => unknown) => fn(chain) : (...args: unknown[]) => (lib.calls.push({ fn: `db.${String(key)}`, args }), chain)) }),
  and: vi.fn(),
  eq: vi.fn(),
  sql: Object.assign(vi.fn(() => ({})), { raw: vi.fn() }),
  stores: {},
}));
vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/cache", () => ({
  applyInvalidation: vi.fn(),
  invalidateStoreCatalog: vi.fn(),
  invalidateStorefront: vi.fn(),
  invalidateStoreCrossSells: vi.fn(),
  souqTags: { product: vi.fn(), store: vi.fn(), all: "souq" },
}));
vi.mock("@workspace/lib/stores/server", () =>
  recorder([
    "setStoreCatalog",
    "setStorePriceRounding",
    "setStoreShopFilters",
    "setStoreShowSku",
    "updateStoreSeo",
    "updateStoreSocialLinks",
    "updateStoreShippingSettings",
    "updateStoreShippingMode",
    "saveStoreShippingZone",
    "deleteStoreShippingZone",
    "applyStoreShippingTemplate",
    "getStore",
    "updateStorePaymentMethod",
    "setStoreDefaultPaymentMethod",
    "setStoreCodDeposit",
  ]),
);
vi.mock("@workspace/lib/souq/seller/server", () => ({
  getSouqExclusionTables: vi.fn(async () => ({ products: true, stores: true })),
  setSouqProductsListed: vi.fn(async (...args: unknown[]) => (lib.calls.push({ fn: "setSouqProductsListed", args }), 1)),
}));
vi.mock("@workspace/lib/payments/store-gateways/server", () => ({
  ...recorder(["connectStoreGateway", "disableTallabyPay", "disconnectStoreGateway", "enableTallabyPay", "setTallabyPayFeePayer"]),
  getStorefrontGateway: vi.fn(async () => null),
}));
vi.mock("@workspace/lib/staff/server", () => recorder(["addStoreStaff", "removeStoreStaff", "updateStoreStaffRole"]));
vi.mock("@workspace/lib/orders", () => ({ sendStoreStaffAddedEmail: vi.fn() }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: vi.fn(async () => true) }));
vi.mock("@workspace/lib/stores/scope/server", () => ({ productInStore: vi.fn(() => ({})), storeHasProduct: vi.fn(), taxonomyItemsInStore: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/storefront-ui-fill.server", () => ({ runStorefrontUiFill: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: vi.fn(async () => "ar"), getTranslations: vi.fn(async () => (key: string) => key) }));

const { saveStoreCatalog } = await import("./catalog.server");
const { saveStoreAppSettings } = await import("./app/app.server");
const { saveStoreCheckoutSettings } = await import("./checkout/checkout-settings.server");
const { saveStoreCrossSell } = await import("./checkout/cross-sell-switch.server");
const { saveStoreMinOrder } = await import("./checkout/min-order.server");
const { saveStoreOrderCountries } = await import("./protection/order-countries.server");
const { saveOrderConfirmTemplate } = await import("./protection/protection.server");
const { saveStoreSalesPopup } = await import("./sales-popup/sales-popup.server");
const { setSouqListingAction } = await import("./souq/souq.server");
const { saveStorePriceRounding } = await import("./price-rounding.server");
const { saveStoreShopFilters } = await import("./shop-filters.server");
const { saveStoreShowSku } = await import("./show-sku.server");
const libStores = await import("@workspace/lib/stores/server");
const { saveShippingSettings, saveShippingMode, deleteShippingZone } = await import("../shipping/shipping.server");
const { saveStoreSeo } = await import("../website/seo/seo.server");
const { saveStoreSocial } = await import("../website/social/social.server");
const { previewStorePriceRounding, applyStorePriceRounding } = await import("./price-rounding-apply.server");
const { saveStorePaymentMethod, saveDefaultPaymentMethod, saveCodDeposit } = await import("./payments/payments.server");
const { turnOnTallabyPay, turnOffTallabyPay, connectGateway, disconnectGateway } = await import("./payments/gateways.server");
const { addStaffMemberAction, changeStaffAccessAction, removeStaffMemberAction } = await import("./staff/staff.server");

type Result = { success: boolean; error?: string };
const DENIED = new Set(["notFound", "forbidden", "unauthorized", "ownerOnly", undefined]);
const denied = (r: Result) => r.success === false && DENIED.has(r.error);

/** The store.settings actions with an input that passes their own validation. */
const SETTINGS_ACTIONS: [string, (storeId: string) => Promise<Result>][] = [
  ["saveStoreCatalog", (s) => saveStoreCatalog(s, { mode: "all", productIds: [] })],
  ["saveStoreAppSettings", (s) => saveStoreAppSettings(s, { showDownloadButton: true } as never)],
  ["saveStoreCheckoutSettings", (s) => saveStoreCheckoutSettings(s, {})],
  ["saveStoreCrossSell", (s) => saveStoreCrossSell(s, true)],
  ["saveStoreMinOrder", (s) => saveStoreMinOrder(s, { enabled: false })],
  ["saveStoreOrderCountries", (s) => saveStoreOrderCountries(s, true)],
  ["saveOrderConfirmTemplate", (s) => saveOrderConfirmTemplate(s, "Please confirm")],
  ["saveStoreSalesPopup", (s) => saveStoreSalesPopup(s, {})],
  ["setSouqListingAction", (s) => setSouqListingAction(s, { listed: true, target: { all: true } })],
  ["saveStorePriceRounding", (s) => saveStorePriceRounding(s, { mode: "none" })],
  ["saveStoreShopFilters", (s) => saveStoreShopFilters(s, "top")],
  ["saveStoreShowSku", (s) => saveStoreShowSku(s, true)],
  ["saveShippingSettings", (s) => saveShippingSettings(s, {})],
  ["saveShippingMode", (s) => saveShippingMode(s, "self")],
  ["deleteShippingZone", (s) => deleteShippingZone(s, "77777777-7777-4777-8777-777777777777")],
  ["saveStoreSeo", (s) => saveStoreSeo(s, {})],
  ["saveStoreSocial", (s) => saveStoreSocial(s, [])],
];

/** Owner only, for every staff role (manager included). */
const OWNER_ONLY_ACTIONS: [string, (storeId: string) => Promise<Result>][] = [
  ["saveStorePaymentMethod", (s) => saveStorePaymentMethod(s, "cod", { enabled: true } as never)],
  ["saveDefaultPaymentMethod", (s) => saveDefaultPaymentMethod(s, null)],
  ["saveCodDeposit", (s) => saveCodDeposit(s, null)],
  ["connectGateway", (s) => connectGateway(s, "paymob", {} as never)],
  ["disconnectGateway", (s) => disconnectGateway(s, "paymob")],
  ["turnOnTallabyPay", (s) => turnOnTallabyPay(s, true)],
  ["turnOffTallabyPay", (s) => turnOffTallabyPay(s)],
  ["addStaffMemberAction", (s) => addStaffMemberAction(s, { email: "x@example.test", role: "orders" })],
  ["changeStaffAccessAction", (s) => changeStaffAccessAction(s, { id: "77777777-7777-4777-8777-777777777777", role: "manager" })],
  ["removeStaffMemberAction", (s) => removeStaffMemberAction(s, { id: "77777777-7777-4777-8777-777777777777" })],
];

beforeEach(() => {
  world = defaultWorld();
  lib.calls.length = 0;
});

describe("store.settings actions (F-09d part 4)", () => {
  for (const [name, run] of SETTINGS_ACTIONS) {
    it(`${name}: the owner as before`, async () => {
      expect(denied(await run(STORE))).toBe(false);
      expect(denied(await run(OTHER_STORE))).toBe(true);
    });

    it(`${name}: a manager of this store, in the owner's account`, async () => {
      asStaff(world, "manager");
      expect(denied(await run(STORE))).toBe(false);
      // Every library write is made in the OWNER's account (its first argument), never the member's;
      // the member may only appear as the actor.
      for (const call of lib.calls.filter((c) => !c.fn.startsWith("db."))) {
        expect(JSON.stringify(call.args[0]), call.fn).not.toContain(world.session!);
      }
    });

    it(`${name}: refuses the other roles, another store and a removed manager`, async () => {
      for (const role of ["orders", "products", "website"]) {
        asStaff(world, role);
        expect(denied(await run(STORE)), role).toBe(true);
      }
      asStaff(world, "manager", OWNER_STORE_2);
      expect(denied(await run(STORE))).toBe(true);
      asStaff(world, "manager", STORE, "removed");
      expect(denied(await run(STORE))).toBe(true);
      expect(lib.calls.filter((c) => c.fn !== "getStore")).toEqual([]);
    });
  }

  it("passes the owner's account and the member as the actor (shipping)", async () => {
    asStaff(world, "manager");
    await saveShippingSettings(STORE, {});
    const call = lib.calls.find((c) => c.fn === "updateStoreShippingSettings")!;
    expect(call.args.slice(0, 3)).toEqual([OWNER, world.session, STORE]);
  });
});

describe("products page filters (F-154e)", () => {
  const saves = () => lib.calls.filter((c) => c.fn === "setStoreShopFilters");

  it("saves in the owner's account with the member as the actor", async () => {
    asStaff(world, "manager");
    expect(await saveStoreShopFilters(STORE, "side")).toMatchObject({ success: true });
    expect(saves()[0]!.args.slice(0, 4)).toEqual([OWNER, world.session, STORE, "side"]);
  });

  it("another seller's store is notFound and saves nothing", async () => {
    expect(await saveStoreShopFilters(OTHER_STORE, "top")).toEqual({ success: false, error: "notFound" });
    expect(saves()).toEqual([]);
  });

  it("a read-only store is readOnly", async () => {
    vi.mocked(libStores.setStoreShopFilters).mockResolvedValueOnce({ success: false, error: "store_read_only" });
    expect(await saveStoreShopFilters(STORE, "top")).toEqual({ success: false, error: "readOnly" });
  });

  it("an invalid value is invalidInput and nothing is saved", async () => {
    for (const bad of ["x", "", null, undefined, 1, { a: 1 }]) {
      expect(await saveStoreShopFilters(STORE, bad)).toEqual({ success: false, error: "invalidInput" });
    }
    expect(saves()).toEqual([]);
  });
});

describe("owner-only store settings (F-09d part 4)", () => {
  for (const [name, run] of OWNER_ONLY_ACTIONS) {
    it(`${name}: refuses every staff role, the manager included`, async () => {
      for (const role of ["manager", "orders", "products", "website"]) {
        asStaff(world, role);
        expect(denied(await run(STORE)), role).toBe(true);
      }
      expect(lib.calls.filter((c) => !c.fn.startsWith("db.") && c.fn !== "getStore")).toEqual([]);
    });
  }
});

describe("rounding existing prices (F-09d part 4)", () => {
  // Prices change (products.edit) by the saved rule (store.settings): the manager only.
  for (const [name, run] of [
    ["previewStorePriceRounding", previewStorePriceRounding],
    ["applyStorePriceRounding", applyStorePriceRounding],
  ] as const) {
    it(`${name}: the owner and a manager pass the guard; the other roles and other stores do not`, async () => {
      expect(denied((await run(STORE)) as Result)).toBe(false);
      asStaff(world, "manager");
      expect(denied((await run(STORE)) as Result)).toBe(false);
      for (const role of ["products", "orders", "website"]) {
        asStaff(world, role);
        expect(denied((await run(STORE)) as Result), role).toBe(true);
      }
      asStaff(world, "manager", OWNER_STORE_2);
      expect(denied((await run(STORE)) as Result)).toBe(true);
    });
  }
});
