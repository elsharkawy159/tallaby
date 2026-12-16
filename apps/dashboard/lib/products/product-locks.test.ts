import { beforeEach, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";

/**
 * "Update from Excel" and "Round existing prices" lock products, then their
 * variants, each by id: the order checkout locks them in (else the two can
 * deadlock), and NO KEY, so a checkout's stock history doesn't wait for them.
 */
const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const PRODUCT = "44444444-4444-4444-8444-444444444444";

const log = vi.hoisted(() => ({ queries: [] as string[] }));

vi.mock("@workspace/db", async () => {
  const drizzle = await import("drizzle-orm");
  const schema = await import("@workspace/db/schema");
  const { drizzle: proxy } = await import("drizzle-orm/pg-proxy");
  const db = proxy(async (query) => {
    log.queries.push(query);
    if (query.includes('from "stores"')) return { rows: [[{ priceRounding: true }]] };
    // One product, its other columns empty; no variants or translations.
    if (query.includes('from "products" where')) return { rows: [[PRODUCT, ...Array(24).fill(null)]] };
    return { rows: [] };
  });
  return { ...schema, ...drizzle, db: Object.assign(db, { transaction: async (fn: (tx: unknown) => unknown) => fn(db) }) };
});
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateProduct: vi.fn(), invalidateProductInventory: vi.fn(), mergeInvalidations: vi.fn() }));
vi.mock("@workspace/db/categories", () => ({ syncCategoryProductCountForProductChange: vi.fn() }));
vi.mock("@workspace/db/inventory", () => ({ setStockContext: vi.fn() }));
vi.mock("@workspace/lib/products/price-rounding", async (original) => ({ ...(await original<object>()), parsePriceRounding: () => ({ mode: "nearest", ending: 0 }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/auth/require-seller.server", () => ({ isAccessError: () => false }));
vi.mock("@/lib/products/price-rounding.server", () => ({ loadProductStoreRounding: async () => null }));
vi.mock("@/lib/products/product-store.server", () => ({
  // The owner: every permission (rounding prices also checks store.settings, F-09d).
  requireProductStore: async () => ({ actor: { kind: "owner", permissions: ["products.manage", "store.settings"] }, seller: { sellerId: SELLER, userId: SELLER, status: "approved" }, store: { id: STORE }, inStore: undefined }),
}));
vi.mock("@/lib/stores/auto-publish-store.server", () => ({ autoPublishStoreIfReady: vi.fn() }));

const { applyExcelUpdateAction } = await import("@/app/[locale]/(main)/stores/[storeId]/products/excel-update/excel-update.server");
const { EXCEL_UPDATE_HEADERS } = await import("@/app/[locale]/(main)/stores/[storeId]/products/excel-update/excel-update.lib");
const { applyStorePriceRounding } = await import("@/app/[locale]/(main)/stores/[storeId]/settings/price-rounding-apply.server");

function expectCheckoutOrder() {
  const locks = log.queries.filter((q) => / for (no key )?update/.test(q));
  expect(locks).toHaveLength(2);
  expect(locks[0]).toMatch(/order by "products"\."id" asc.* for no key update( of "products")?$/);
  expect(locks[1]).toMatch(/order by "product_variants"\."id" asc for no key update( of "product_variants")?$/);
}

beforeEach(() => {
  log.queries.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("Update from Excel locks in checkout's order", async () => {
  const workbook = XLSX.utils.book_new();
  const header = EXCEL_UPDATE_HEADERS.en;
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([{ ...Object.fromEntries(Object.values(header).map((h) => [h, ""])), [header.productId]: PRODUCT, [header.sku]: "S" }]));
  const form = new FormData();
  form.set("file", new File([XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer], "products.xlsx"));
  await applyExcelUpdateAction(STORE, form);
  expectCheckoutOrder();
});

it("Round existing prices locks in checkout's order", async () => {
  await applyStorePriceRounding(STORE);
  expectCheckoutOrder();
});
