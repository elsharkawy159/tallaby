import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const productRows = vi.fn(async (_limit: number): Promise<unknown[]> => []);
const variantRows = vi.fn(async (): Promise<unknown[]> => []);
const applyBundles = vi.fn(async (_storeId: string, rows: unknown[]): Promise<unknown[]> => rows);
type CacheConfig = { name: string; ttl: number; tags: (...args: unknown[]) => string[]; query: (...args: unknown[]) => Promise<unknown> };
const cached = vi.hoisted(() => ({ config: null as unknown, results: [] as unknown[], keys: [] as unknown[][] }));
const eqCalls = vi.hoisted(() => [] as unknown[][]);

vi.mock("@workspace/db", () => {
  const op = (name: string) => () => name;
  const products = { table: "products", id: "p.id", sellerId: "p.seller", status: "p.status", hideFromListings: "p.hidden" };
  const productVariants = { table: "variants" };
  const chain = (table: unknown) => {
    const self = {
      where: () => self,
      orderBy: () => (table === productVariants ? variantRows() : self),
      limit: (n: number) => productRows(n),
    };
    return self;
  };
  return {
    db: { select: () => ({ from: chain }) },
    products,
    productVariants,
    eq: (...args: unknown[]) => void eqCalls.push(args),
    and: op("and"),
    asc: op("asc"),
    desc: op("desc"),
    inArray: op("in"),
  };
});
const shownInStore = vi.hoisted(() => vi.fn(() => "shown"));
vi.mock("@workspace/lib/stores/scope/server", () => ({ productShownInStore: shownInStore }));
vi.mock("@workspace/lib/products/bundles/server", () => ({ applyBundleAvailability: applyBundles }));
vi.mock("@/lib/storefront.server", () => ({
  storefrontCatalog: async ({ storeId }: { storeId: string }) => ({ storeId, catalogSplit: true }),
  storefrontCatalogTags: (sellerId: string, storeId: string) => [`${sellerId}:${storeId}`],
}));
const searchIds = vi.hoisted(() => vi.fn(async (..._args: unknown[]): Promise<string[]> => []));
vi.mock("@/lib/products/product-list.server", () => ({ searchStoreProductIds: searchIds }));
vi.mock("@workspace/cache", () => ({
  cacheProfiles: { listing: 900 },
  createCachedQuery: (cfg: CacheConfig) => {
    cached.config = cfg;
    return async (...args: unknown[]) => {
      cached.keys.push(args);
      const result = await cfg.query(...args);
      cached.results.push(result);
      // As the real cache does: what comes back went through JSON.
      return JSON.parse(JSON.stringify(result));
    };
  },
}));

const { buildShopIndex, getShopIndex, loadShopListing } = await import("./shop-index.server");
const { NO_SHOP_FILTERS } = await import("./shop-filters.lib");
type Source = Parameters<typeof buildShopIndex>[0][number];
type Variant = Source["variants"][number];

const variant = (patch: Partial<Variant> = {}): Variant => ({ option1: null, option2: null, option3: null, localized: null, stock: 1, ...patch });
const source = (patch: Partial<Source> = {}): Source => ({
  id: "p1",
  price: { list: 100, final: 100 },
  quantity: "5",
  trackStock: true,
  isBundle: false,
  minOrderQuantity: 1,
  averageRating: null,
  sellerBrandId: null,
  sellerCategoryId: null,
  categoryId: "cat",
  variants: [],
  ...patch,
});
const first = (row: Source, locale = "en") => buildShopIndex([row], locale).rows[0]!;

const redBoth = {
  ar: { title: "أحمر", option1: "اللون: أحمر" },
  en: { title: "Red", option1: "Color: Red" },
  optionMeta: [{ kind: "color" }],
};

describe("buildShopIndex", () => {
  it("gives one colour one key, labelled in the page's language", () => {
    const rows = [
      source({ id: "a", variants: [variant({ option1: "Color: Red", localized: redBoth })] }),
      source({ id: "b", variants: [variant({ option1: "اللون: أحمر" })] }),
    ];
    const en = buildShopIndex(rows, "en");
    const ar = buildShopIndex(rows, "ar");
    expect(en.rows.map((r) => r.variants[0]!.colors)).toEqual([["red"], ["red"]]);
    expect(ar.rows.map((r) => r.variants[0]!.colors)).toEqual([["red"], ["red"]]);
    expect(en.colors).toEqual({ red: { label: "Red", hex: "#ef4444" } });
    expect(ar.colors.red!.label).toBe("أحمر");
  });

  it("keeps the key of an unknown colour the same in every language", () => {
    const localized = {
      ar: { title: "", option1: "اللون: وردي مطفي" },
      en: { title: "", option1: "Color: Dusty Rose" },
      fr: { title: "", option1: "Couleur: Vieux rose" },
      optionMeta: [{ kind: "color", swatch: "#c08081" }],
    };
    const row = source({ variants: [variant({ option1: "Color: Dusty Rose", localized })] });
    for (const [locale, label] of [["en", "Dusty Rose"], ["ar", "وردي مطفي"], ["fr", "Vieux rose"], ["de", "Dusty Rose"]] as const) {
      expect(buildShopIndex([row], locale).colors).toEqual({ "dusty rose": { label, hex: "#c08081" } });
    }
  });

  it("reads an option written only in Arabic, whatever the page's language", () => {
    const row = source({ variants: [variant({ localized: { ar: { title: "", option1: "المقاس: كبير" }, en: { title: "" }, optionMeta: [{ kind: "size" }] } })] });
    for (const locale of ["ar", "en", "fr"]) expect(first(row, locale).variants[0]!.sizes).toEqual(["كبير"]);
  });

  it("lets the option's kind win over its name, and a custom kind go by name", () => {
    const kinds = (kind: string | undefined, option1: string) => {
      const v = first(source({ variants: [variant({ option1, localized: { optionMeta: [{ kind }] } })] })).variants[0];
      return v ? [v.colors, v.sizes] : null;
    };
    expect(kinds("size", "Color: Navy")).toEqual([[], ["navy"]]);
    expect(kinds("color", "Shade: Navy")).toEqual([["navy"], []]);
    expect(kinds("material", "Color: Navy")).toBeNull();
    expect(kinds("custom", "Colour: Navy")).toEqual([["navy"], []]);
    expect(kinds(undefined, "المقاس: XXL")).toEqual([[], ["2xl"]]);
  });

  it("prefers any seller swatch to the known colour", () => {
    const rows = [
      source({ id: "a", variants: [variant({ option1: "Color: Red" })] }),
      source({ id: "b", variants: [variant({ option1: "Color: red", localized: { optionMeta: [{ kind: "color", swatch: "#dd0000" }] } })] }),
    ];
    expect(buildShopIndex(rows, "en").colors.red).toEqual({ label: "Red", hex: "#dd0000" });
  });

  it("drops variants without colour or size and merges equal ones, but not their stock", () => {
    const row = first(
      source({
        variants: [
          variant({ option1: "Size: M", option2: "Material: Cotton", stock: 0 }),
          variant({ option1: "Size: m", option2: "Material: Linen", stock: 0 }),
          variant({ option1: "Size: M", option2: "Material: Silk", stock: 2 }),
          variant({ option1: "Material: Wool" }),
        ],
      }),
    );
    expect(row.variants).toEqual([
      { colors: [], sizes: ["m"], inStock: false },
      { colors: [], sizes: ["m"], inStock: true },
    ]);
  });

  it("is in stock when any variant is, also one that has no colour or size", () => {
    const withStock = (...stock: (number | null)[]) => first(source({ quantity: "9", variants: stock.map((n) => variant({ option1: "Material: X", stock: n })) })).inStock;
    expect(withStock(0, 3)).toBe(true);
    expect(withStock(0, null)).toBe(false);
  });

  it("counts the minimum order for a product without variants, as the card does", () => {
    expect(first(source({ quantity: "2", minOrderQuantity: 3 })).inStock).toBe(false);
    expect(first(source({ quantity: "3", minOrderQuantity: 3 })).inStock).toBe(true);
    expect(first(source({ quantity: "0" })).inStock).toBe(false);
  });

  it("is always in stock with unlimited stock, variants included", () => {
    const row = first(source({ trackStock: false, quantity: "0", variants: [variant({ option1: "Size: S", stock: 0 })] }));
    expect(row.inStock).toBe(true);
    expect(row.variants[0]!.inStock).toBe(true);
  });

  it("reads price and sale as the card does", () => {
    expect(first(source({ price: { list: 200, final: 150 } }))).toMatchObject({ price: 150, onSale: true });
    expect(first(source({ price: { list: 150, final: 150 } }))).toMatchObject({ price: 150, onSale: false });
    expect(first(source({ price: { list: 150 } }))).toMatchObject({ price: 150, onSale: false });
  });

  it("treats property names typed as options as plain text", () => {
    const names = ["constructor", "__proto__", "toString"];
    const index = buildShopIndex([source({ variants: names.map((n) => variant({ option1: `Color: ${n}`, option2: `Size: ${n}` })) })], "en");
    expect(Object.keys(index.colors).sort()).toEqual(["__proto__", "constructor", "tostring"]);
    expect(Object.keys(index.sizes)).toHaveLength(3);
    for (const key of Object.keys(index.colors)) expect(index.colors[key]).toMatchObject({ hex: null });
    expect(({} as Record<string, unknown>).label).toBeUndefined();
  });

  it("leaves out a value too long for the address", () => {
    expect(first(source({ variants: [variant({ option1: `Color: ${"x".repeat(61)}` })] })).variants).toEqual([]);
  });

  it("survives broken stored options", () => {
    const broken = [{ optionMeta: [null] }, { optionMeta: "x" }, [], "text", 5, { optionMeta: [{ kind: 3, swatch: 7 }] }];
    const index = buildShopIndex([source({ variants: broken.map((localized) => variant({ option1: "Color: Teal", localized })) })], "ar");
    expect(index.colors).toEqual({ teal: { label: "Teal", hex: null } });
  });
});

/** Database rows: products without their variants, and the variants with their product id. */
function database(rows: Source[]) {
  productRows.mockImplementation(async (limit) => rows.slice(0, limit).map(({ variants: _variants, ...row }) => row));
  variantRows.mockImplementation(async () => rows.flatMap((row) => row.variants.map((v) => ({ ...v, productId: row.id }))));
}

describe("getShopIndex", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cached.results.length = 0;
    cached.keys.length = 0;
    eqCalls.length = 0;
    applyBundles.mockImplementation(async (_storeId, rows) => rows);
  });

  it("returns through the cache exactly what buildShopIndex makes", async () => {
    const rows = [
      source({ id: "a", averageRating: 4.5, sellerBrandId: "b1", sellerCategoryId: "s1", price: { list: 90, final: 70.5 }, variants: [variant({ option1: "Color: Red", option2: "Size: M" }), variant({ option1: "Color: __proto__", option2: 'Size: 15"', stock: 0 })] }),
      source({ id: "b", quantity: "0", categoryId: null }),
    ];
    database(rows);
    expect(await getShopIndex("seller", "store", "en")).toEqual(buildShopIndex(rows, "en"));
  });

  it("reads the seller's active, listed products the store shows, keyed by catalog mode and language", async () => {
    database([]);
    await getShopIndex("seller", "store", "ar");
    expect(eqCalls).toEqual([["p.status", "active"], ["p.hidden", false], ["p.seller", "seller"]]);
    expect(shownInStore).toHaveBeenCalledWith({ storeId: "store", catalogSplit: true });
    expect(cached.keys).toEqual([["seller", "store", true, "ar"]]);
    const config = cached.config as CacheConfig;
    expect(config).toMatchObject({ name: "storefront:shop-index:v1", ttl: 900 });
    expect(config.tags("seller", "store", true, "ar")).toEqual(["seller:store"]);
    expect(applyBundles).not.toHaveBeenCalled();
  });

  it("takes a bundle's stock live, after the cache", async () => {
    database([
      source({ id: "sold-out", isBundle: true, trackStock: false }),
      source({ id: "few", isBundle: true, trackStock: false, minOrderQuantity: 3 }),
      source({ id: "unlimited", isBundle: true, trackStock: false }),
      source({ id: "plain" }),
    ]);
    const stock: Record<string, object> = { "sold-out": { trackStock: true, quantity: 0 }, few: { trackStock: true, quantity: 2 }, unlimited: { trackStock: false } };
    applyBundles.mockImplementation(async (_storeId, rows) => (rows as { id: string }[]).map((row) => ({ ...row, ...stock[row.id] })));
    const index = await getShopIndex("seller", "store", "en");
    expect(index!.rows.map((r) => [r.id, r.inStock])).toEqual([["sold-out", false], ["few", false], ["unlimited", true], ["plain", true]]);
    expect(applyBundles).toHaveBeenCalledTimes(1);
    expect(applyBundles.mock.calls[0]![0]).toBe("store");
  });

  it("answers null past 5,000 products, reads one more at most, and caches that answer", async () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    database(Array.from({ length: 5200 }, (_, i) => source({ id: `p${i}` })));
    expect(await getShopIndex("seller", "store", "en")).toBeNull();
    expect(productRows).toHaveBeenCalledWith(5001);
    expect(variantRows).not.toHaveBeenCalled();
    expect(cached.results).toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });

  it("answers null on a failed read, logged and never cached", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    productRows.mockRejectedValue(new Error("down"));
    expect(await getShopIndex("seller", "store", "en")).toBeNull();
    database([source({ isBundle: true })]);
    applyBundles.mockRejectedValue(new Error("down"));
    expect(await getShopIndex("seller", "store", "en")).toBeNull();
    expect(cached.results).toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });

  it("keeps 5,000 products with 60 variants each well under the 2 MB cache entry limit", async () => {
    const hex = (n: number) => createHash("md5").update(String(n)).digest("hex");
    const uuid = (n: number) => hex(n).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
    const rows = Array.from({ length: 5000 }, (_, i) =>
      source({
        id: uuid(i),
        price: { list: 100 + (i % 977), final: 90 + (i % 613) + 0.5 },
        averageRating: (i % 50) / 10,
        sellerBrandId: uuid(10_000 + (i % 80)),
        sellerCategoryId: uuid(20_000 + (i % 60)),
        categoryId: uuid(30_000 + (i % 200)),
        // 10 of 40 colours by 6 sizes, with stock that follows no pattern.
        variants: Array.from({ length: 60 }, (_, j) =>
          variant({ option1: `Color: shade ${(i * 7 + Math.floor(j / 6)) % 40}`, option2: `Size: ${36 + (j % 6)}`, stock: parseInt(hex(i * 60 + j).slice(0, 1), 16) % 2 }),
        ),
      }),
    );
    database(rows);
    const index = await getShopIndex("seller", "store", "en");
    expect(index!.rows).toHaveLength(5000);
    // Next measures the entry with the value already stringified inside it.
    const size = JSON.stringify({ body: JSON.stringify(cached.results[0]) }).length;
    expect(size).toBeLessThan(1_000_000);
  }, 30_000);
});

describe("loadShopListing", () => {
  const red = (id: string, patch: Partial<Source> = {}) => source({ id, variants: [variant({ option1: "Color: Red" })], ...patch });
  const blue = (id: string, patch: Partial<Source> = {}) => source({ id, variants: [variant({ option1: "Color: Blue" })], ...patch });
  const rows = [
    red("r1", { sellerBrandId: "b1" }),
    red("r2", { sellerBrandId: "b2", sellerCategoryId: "s1" }),
    red("r3", { sellerBrandId: "b1", sellerCategoryId: "s1" }),
    red("r4", { sellerBrandId: "b2" }),
    blue("u1", { sellerBrandId: "b1" }),
    blue("u2", { sellerBrandId: "b1", sellerCategoryId: "s1" }),
    blue("u3", { sellerBrandId: "b2" }),
    blue("u4", { sellerBrandId: "b2" }),
  ];
  const base = { sellerId: "seller", storeId: "store", locale: "en" };
  const onlyRed = { ...NO_SHOP_FILTERS, colors: ["red"] };
  const category = { sellerCategoryId: "s1", sourceCategoryId: null, categoryIds: [], children: [] };

  beforeEach(() => {
    vi.clearAllMocks();
    database(rows);
    searchIds.mockResolvedValue([]);
  });

  it("lists as today when no new filter is on, with the choices to show", async () => {
    const listing = await loadShopListing({ ...base, filters: NO_SHOP_FILTERS });
    expect(listing).toMatchObject({ ids: null, total: 8, applied: NO_SHOP_FILTERS });
    expect(listing.facets!.colors.map((c) => [c.key, c.count])).toEqual([["blue", 4], ["red", 4]]);
    expect(searchIds).not.toHaveBeenCalled();
  });

  it("keeps a category, one brand or a search alone on today's read", async () => {
    searchIds.mockResolvedValue(["r1", "r2", "gone"]);
    expect(await loadShopListing({ ...base, category, filters: NO_SHOP_FILTERS })).toMatchObject({ ids: null, total: 3 });
    expect(await loadShopListing({ ...base, brandId: "b1", filters: NO_SHOP_FILTERS })).toMatchObject({ ids: null, total: 4 });
    expect(await loadShopListing({ ...base, search: "mug", filters: NO_SHOP_FILTERS })).toMatchObject({ ids: null, total: 2 });
  });

  it("narrows by filters, category, one brand and search together, and counts what it lists", async () => {
    expect(await loadShopListing({ ...base, filters: onlyRed })).toMatchObject({ ids: ["r1", "r2", "r3", "r4"], total: 4, applied: onlyRed, labels: { "color:red": "Red" } });
    expect(await loadShopListing({ ...base, category, brandId: "b1", filters: onlyRed })).toMatchObject({ ids: ["r3"], total: 1 });
    searchIds.mockResolvedValue(["r2", "r4", "u1", "gone"]);
    const listing = await loadShopListing({ ...base, search: "mug", filters: onlyRed });
    expect(searchIds).toHaveBeenCalledWith("seller", "store", "mug", "en");
    expect(listing).toMatchObject({ ids: ["r2", "r4"], total: 2 });
    // Counts cover the search's products only.
    expect(listing.facets!.colors.map((c) => [c.key, c.count])).toEqual([["red", 2], ["blue", 1]]);
  });

  it("counts one brand as a brand pick", async () => {
    const { facets } = await loadShopListing({ ...base, brandId: "b1", filters: onlyRed });
    expect(facets!.colors.map((c) => [c.key, c.count])).toEqual([["blue", 2], ["red", 2]]);
    expect(facets!.brands.map((b) => [b.key, b.count])).toEqual([["b1", 2], ["b2", 2]]);
  });

  it("matches nothing as an empty list, not as no filter", async () => {
    expect(await loadShopListing({ ...base, filters: { ...onlyRed, min: 500 } })).toMatchObject({ ids: [], total: 0 });
  });

  it("ignores colours and sizes the store doesn't have", async () => {
    const unknown = { ...NO_SHOP_FILTERS, colors: ["zzz", "constructor"], sizes: ["zzz"] };
    expect(await loadShopListing({ ...base, filters: unknown })).toMatchObject({ ids: null, total: 8, applied: NO_SHOP_FILTERS });
    expect(await loadShopListing({ ...base, filters: { ...unknown, colors: ["zzz", "red"] } })).toMatchObject({ total: 4, applied: onlyRed });
  });

  it("shows no choices under 8 products in the whole store, and still applies the address", async () => {
    database(rows.slice(0, 7));
    expect(await loadShopListing({ ...base, filters: onlyRed })).toMatchObject({ ids: ["r1", "r2", "r3", "r4"], facets: null, total: 4 });
  });

  it("lists as unfiltered, with nothing applied, when the index or the search can't be read", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const unfiltered = { ids: null, facets: null, total: null, applied: NO_SHOP_FILTERS };
    searchIds.mockRejectedValue(new Error("down"));
    expect(await loadShopListing({ ...base, search: "mug", filters: onlyRed })).toEqual(unfiltered);
    productRows.mockRejectedValue(new Error("down"));
    expect(await loadShopListing({ ...base, search: "mug", filters: onlyRed })).toEqual(unfiltered);
    expect(searchIds).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
