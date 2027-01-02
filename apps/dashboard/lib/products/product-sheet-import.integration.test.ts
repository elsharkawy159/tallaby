import { randomUUID } from "node:crypto";
import { createTranslator } from "next-intl";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as XLSX from "xlsx";
import en from "@/messages/en.json";
import type { ParsedBulkRow } from "@/actions/products";
import { sheetHeaders } from "@/lib/product-sheet.lib";
import { createAuthUsers } from "../../../../packages/db/src/testing/auth-users";

/**
 * "Import Products" from the file to the database: the template as downloaded,
 * a file made from the template before 2026-12-31, and an exported file. Runs
 * only when TEST_DATABASE_URL is set; never point it at production. The session's
 * store, the cache and the category counters are stubbed.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const ids = vi.hoisted(() => ({ seller: "", store: "" }));
vi.mock("@/actions/auth", () => ({ getUser: async () => ({ user: { id: ids.seller } }) }));
vi.mock("@/lib/auth/seller-access", () => ({ getSellerAccess: async () => ({ allowed: true, status: "approved" }) }));
vi.mock("@/lib/products/product-store.server", async () => {
  const { sql } = await import("drizzle-orm");
  const context = async () => ({ actor: { userId: ids.seller, permissions: ["products.add", "products.write"] }, seller: { sellerId: ids.seller, userId: ids.seller }, store: { id: ids.store }, catalogSplit: true, inStore: sql`true` });
  return {
    requireProductStore: context,
    requireStoreProduct: context,
    requireProductSeller: async () => ({ ...(await context()).seller, storeId: ids.store }),
    assertProductTaxonomyInStore: async () => {},
    taxonomyScopeOf: () => ({ sellerId: ids.seller, storeId: ids.store, catalogSplit: true }),
  };
});
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async (namespace: string) => createTranslator({ locale: "en", messages: en as never, namespace: namespace as never }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {}, updateTag: () => {}, unstable_cache: (fn: unknown) => fn }));
vi.mock("@workspace/cache", async (importOriginal) => ({ ...(await importOriginal<typeof import("@workspace/cache")>()), applyInvalidation: async () => {}, createCachedQuery: ({ query }: { query: unknown }) => query }));
vi.mock("@workspace/db/categories", () => ({
  syncCategoryProductCountForProductChange: async () => {},
  syncCategoryProductCountForProductMutation: async () => {},
  syncCategoryProductCountOnDelete: async () => {},
}));

// The photo's site and our storage: a link with "gone" in it doesn't open.
vi.mock("@workspace/lib/agents/server", () => ({
  fetchPublicImage: async (url: string) => {
    if (url.includes("gone")) throw new Error("http_error");
    return { bytes: new Uint8Array([1]), mime: "image/jpeg", ext: "jpg" };
  },
}));
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({ storage: { from: () => ({ upload: async (path: string) => ({ data: { path }, error: null }), remove: async () => ({}) }) } }),
}));
const STORED = expect.stringMatching(/^\d{4}-\d\d-\d\d\/[\w-]+\.jpg$/);

describe.skipIf(!TEST_DATABASE_URL)("product sheet import (integration)", { timeout: 60_000 }, () => {
  const run = randomUUID().slice(0, 8);
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("@/actions/products")) });

  const fileOf = (bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) => {
    const form = new FormData();
    form.append("file", new File([bytes], "products.xlsx"));
    return form;
  };
  const sheetFile = (rows: Record<string, unknown>[], header?: string[]) => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows, { header }), "Products");
    return fileOf(XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
  };
  const preview = async (form: FormData) => {
    const result = await (await load()).bulkUploadProductsAction(ids.store, form);
    if (!result.success) throw new Error(JSON.stringify(result));
    return { records: result.valid as ParsedBulkRow[], invalid: result.invalid };
  };
  const insert = async (records: ParsedBulkRow[]) => (await load()).bulkInsertProductsAction(ids.store, records);
  const saved = async (sku: string) => {
    const { db, products, eq } = await load();
    const row = await db.query.products.findFirst({ where: eq(products.sku, sku), with: { productVariants: true, productTranslations: true, sellerCategory: true, sellerBrand: true } });
    return row!;
  };

  beforeAll(async () => {
    ids.seller = randomUUID();
    const { db, eq, users, sellers, stores, categories } = await load();
    await createAuthUsers(ids.seller);
    await db.insert(users).values({ id: ids.seller, isGuest: false, role: "seller" });
    await db.insert(sellers).values({ id: ids.seller, businessName: run, displayName: run, slug: `sheet-${run}`, subdomain: `sheet-${run}`, supportEmail: "sheet@example.test", status: "approved" });
    // A trigger adds the seller's first store.
    ids.store = (await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, ids.seller)))[0]!.id;
    await db.insert(categories).values({ name: `T-shirts ${run}`, nameAr: "تيشيرتات", slug: `t-shirts-${run}`, level: 1 } as never);
  }, 60_000);

  it.each(["ar", "en"] as const)("the %s template adds one complete product with six variants", async (locale) => {
    const { buildProductTemplate, templateExample } = await import("./product-template.server");
    const { records, invalid } = await preview(fileOf(await buildProductTemplate(locale, [])));
    expect(invalid).toEqual([]);
    expect(records).toHaveLength(1);
    const sku = `T-${locale}-${run}`;
    records[0]!.product.sku = sku;
    expect(await insert(records)).toMatchObject({ success: true, inserted: 1, errors: [] });

    const example = templateExample(locale);
    const product = await saved(sku);
    expect(product).toMatchObject({ status: "active", storeId: ids.store, condition: "new", images: [STORED], dimensions: { weight: 200, weightUnit: "g" } });
    expect(Number(product.quantity)).toBe(50);
    expect(product.price).toMatchObject({ list: 350, final: 299 });
    expect(product.sellerCategory!.name).toBe(example.category);
    expect(product.sellerBrand!.name).toBe(example.brand);
    const text = Object.fromEntries(product.productTranslations.map((row) => [row.locale, row]));
    expect([text.ar!.title, text.en!.title]).toEqual([example.titleAr, example.titleEn]);
    expect(text[locale]!.metaTitle).toBe(example.seoTitle);
    expect(product.productVariants).toHaveLength(6);
    expect(product.productVariants.map((v) => v.sku).sort()).toEqual([1, 2, 3, 4, 5, 6].map((n) => `${sku}-${n}`));
    const amounts = product.productVariants.sort((a, b) => a.position! - b.position!).map((v) => [(v.price as { list: number }).list, (v.price as { final: number }).final, Number(v.stock)]);
    expect(amounts).toEqual([[350, 299, 10], [350, 299, 10], [350, 299, 10], [350, 299, 10], [400, 350, 5], [400, 350, 5]]);
  });

  it("a file from the old template still works, and a no in Is Active is a draft", async () => {
    const old = { SKU: `OLD-${run}`, Title: "Portable Fan", Description: "A fan.", Category: "Fans", Brand: "", "Base Price": 300, "List Price": 300, "Final Price": 150, Quantity: 7, Condition: "new", "Is Active": "false", Images: "https://cdn.example.com/a.b.jpg" };
    const { records, invalid } = await preview(sheetFile([old]));
    expect(invalid).toEqual([]);
    expect(await insert(records)).toMatchObject({ inserted: 1, errors: [] });
    const product = await saved(old.SKU);
    expect(product).toMatchObject({ status: "draft", images: [STORED] });
    expect(product.productVariants).toEqual([]);
    expect(Number(product.quantity)).toBe(7);
  });

  it("names the row and what is wrong in it, and adds the others", async () => {
    const headers = sheetHeaders("en");
    const good = { "Name (English)": "Mug", Price: 120, Category: "Mugs" };
    const { records, invalid } = await preview(
      sheetFile(
        [
          { ...good, SKU: `MUG-${run}` },
          { ...good, "Name (English)": "" },
          { ...good, Price: "" },
          { ...good, "Sale price": 200 },
          { ...good, "Values 1": "S, M" },
          { ...good, "Option 1": "Size" },
          { ...good, "Stock per variant": "many" },
          { ...good, SKU: `MUG-${run}` },
        ],
        headers,
      ),
    );
    expect(records.map((record) => record.row)).toEqual([2]);
    expect(invalid.map(({ row, message }) => `${row}: ${message}`)).toEqual([
      "3: no product name",
      "4: no price",
      "5: the sale price is higher than the price",
      "6: option values with no option name",
      "7: an option with no values",
      "8: the stock must be a whole number",
      `9: SKU MUG-${run} is in the file twice`,
    ]);
    expect(await insert(records)).toMatchObject({ inserted: 1, errors: [] });
    // The same rows again: refused, not added twice.
    expect(await insert(records)).toMatchObject({ inserted: 0, errors: [{ row: 2, message: `SKU MUG-${run} is already used by another product` }] });
  });

  it("a photo that doesn't open is left out, and the row says so", async () => {
    const good = { "Name (English)": "Lamp", Price: 90, Category: "Lamps" };
    const { records } = await preview(
      sheetFile([{ ...good, SKU: `LAMP-A-${run}`, "Photo links": "https://a.test/1.jpg;https://a.test/gone.jpg" }, { ...good, SKU: `LAMP-B-${run}`, "Photo links": "https://a.test/gone.jpg" }], sheetHeaders("en")),
    );
    expect(await insert(records)).toMatchObject({ inserted: 2, errors: [], photosMissing: [2, 3] });
    expect(await saved(`LAMP-A-${run}`)).toMatchObject({ status: "active", images: [STORED] });
    expect(await saved(`LAMP-B-${run}`)).toMatchObject({ status: "draft", images: [] });
  });

  it("options changed in the browser are checked again on the server", async () => {
    const { records } = await preview(sheetFile([{ "Name (English)": "Cap", Price: 90, Category: "Caps", SKU: `CAP-${run}`, "Option 1": "Size", "Values 1": "S, M" }], sheetHeaders("en")));
    records[0]!.options = [{ name: "Size", values: Array.from({ length: 101 }, (_, i) => `v${i}`) }];
    expect(await insert(records)).toMatchObject({ inserted: 0, errors: [{ message: "more than 100 variants for one product" }] });
  });

  it("one option over three columns, with a price and a stock for each value, is live when the file says so", async () => {
    const sizes = { "الخيار 1": "المقاس", "قيم الخيار 1": "مقاس 1: من 60 لـ 80 كيلو, مقاس 2: من 85 لـ 120 كيلو", "الخيار 2": "المقاس", "قيم الخيار 2": "مقاس 3", "الخيار 3": "المقاس", "قيم الخيار 3": "مقاس 4" };
    const base = { "الاسم بالعربية": "جلابية استقبال", "السعر": "900, 950, 1000, 1050", "الكمية لكل نوع": "1, 2, 0, 4", "الفئة": "جلاليب استقبال", "روابط الصور": "96e75028/2026-12-30/1796000000-a.jpg", "النشر": "نشط", ...sizes };
    const { records, invalid } = await preview(sheetFile([{ ...base, "رمز المنتج (SKU)": `G-${run}` }, { ...base, "رمز المنتج (SKU)": `G2-${run}`, "السعر": "900, 950" }], sheetHeaders("ar")));
    expect(invalid.map(({ row }) => row)).toEqual([3]);
    expect(await insert(records)).toMatchObject({ inserted: 1, errors: [] });
    const product = await saved(`G-${run}`);
    expect(product.status).toBe("active");
    expect(Number(product.quantity)).toBe(7);
    expect(product.productVariants.sort((a, b) => a.position! - b.position!).map((v) => [(v.price as { final: number }).final, Number(v.stock)])).toEqual([[900, 1], [950, 2], [1000, 0], [1050, 4]]);
  });

  it("amounts changed in the browser are checked again on the server", async () => {
    const { records } = await preview(sheetFile([{ "Name (English)": "Cap", Price: "90, 95", Category: "Caps", SKU: `CAP2-${run}`, "Option 1": "Size", "Values 1": "S, M" }], sheetHeaders("en")));
    for (const amounts of [records[0]!.amounts.slice(1), records[0]!.amounts.map((each) => ({ ...each, price: -1 }))]) {
      expect(await insert([{ ...records[0]!, amounts }])).toMatchObject({ inserted: 0, errors: [{ row: 2 }] });
    }
  });

  it("an exported file imports as the same product", async () => {
    const { listSellerProductsForExport } = await import("@/app/[locale]/(main)/stores/[storeId]/products/_components/products-list.query");
    const { productsToSheetRows } = await import("@/lib/product-excel");
    const sku = `T-en-${run}`;
    const exported = await listSellerProductsForExport(ids.seller, undefined, { tab: "all", q: sku, category: "", sort: "newest", page: 1, size: 20 } as never, "en");
    expect(exported).toHaveLength(1);
    const [row] = productsToSheetRows(exported, "en");
    const { records, invalid } = await preview(sheetFile([{ ...row, SKU: `${sku}-B` }], sheetHeaders("en")));
    expect(invalid).toEqual([]);
    expect(await insert(records)).toMatchObject({ inserted: 1 });
    const [first, second] = [await saved(sku), await saved(`${sku}-B`)];
    const shape = (product: typeof first) => ({
      price: product.price, quantity: product.quantity, images: product.images, dimensions: product.dimensions, category: product.sellerCategoryId, brand: product.sellerBrandId,
      texts: product.productTranslations.map(({ locale, title, description, metaTitle, metaDescription }) => ({ locale, title, description, metaTitle, metaDescription })).sort((a, b) => a.locale.localeCompare(b.locale)),
      variants: product.productVariants.map(({ title, option1, option2, stock, price, localized }) => ({ title, option1, option2, stock, price, localized })).sort((a, b) => String(a.title).localeCompare(String(b.title))),
    });
    expect(shape(second)).toEqual(shape(first));
  });
});
