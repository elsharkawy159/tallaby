import { STAFF_PERMISSIONS } from "@workspace/lib/staff";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";

/**
 * The products page shows its frame before the database answers, so the reads
 * start un-awaited. These tests hold what must not change with that: no
 * product is read before the store check passes, every read takes the checked
 * account and store, and a refused store still answers as it did.
 */

const mocks = vi.hoisted(() => ({
  loadProductStorePage: vi.fn(),
  requireSeller: vi.fn(),
  listSellerProductsPage: vi.fn(),
  countSellerProductsByTab: vi.fn(),
  listSellerProductCategories: vi.fn(),
  loadProductLinkStores: vi.fn(),
  productStoreLinks: vi.fn(),
  loadProductViewStats: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));
vi.mock("@/lib/auth/require-seller.server", () => ({ requireSeller: mocks.requireSeller }));
vi.mock("@/lib/products/product-store.server", () => ({
  loadProductStorePage: mocks.loadProductStorePage,
  taxonomyScopeOf: (ctx: { seller: { sellerId: string }; store: { id: string } }) => ({ sellerId: ctx.seller.sellerId, storeId: ctx.store.id }),
}));
vi.mock("./products-list.query", () => ({
  listSellerProductsPage: mocks.listSellerProductsPage,
  countSellerProductsByTab: mocks.countSellerProductsByTab,
  listSellerProductCategories: mocks.listSellerProductCategories,
}));
vi.mock("./product-store-links.data", () => ({
  loadProductLinkStores: mocks.loadProductLinkStores,
  productStoreLinks: mocks.productStoreLinks,
}));
vi.mock("./product-views.data", () => ({ loadProductViewStats: mocks.loadProductViewStats }));
vi.mock("./product-views.client", () => ({ ProductViewsProvider: () => null }));
vi.mock("./vendor-products.section", () => ({ VendorProductsSection: () => null }));

import { VendorProductsData } from "./vendor-products.data";
import { VendorProductsSection } from "./vendor-products.section";

type Props = Record<string, unknown> & { children?: ReactNode };
function elements(node: ReactNode): ReactElement<Props>[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement<Props>(child) ? [child, ...elements(child.props.children)] : [],
  );
}

/** The page's section props, and the server component that throws what a read threw. */
async function render(storeId: string | null = "store-1") {
  const all = elements(await VendorProductsData({ storeId, searchParams: {} }));
  const section = all.find((e) => e.type === VendorProductsSection)!.props as {
    counts: Promise<unknown>;
    categories: Promise<unknown>;
    list: Promise<{ products: { id: string; storeUrl: string | null }[] } | null>;
  };
  const errors = all.find((e) => "reads" in e.props)!;
  return { section, throwReadErrors: () => (errors.type as (props: Props) => Promise<null>)(errors.props) };
}

const listReads = [mocks.listSellerProductsPage, mocks.countSellerProductsByTab, mocks.listSellerProductCategories];
const ctx = { actor: { kind: "owner", permissions: STAFF_PERMISSIONS }, seller: { sellerId: "seller-1" }, store: { id: "store-1" }, inStore: "in-store-1" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.loadProductStorePage.mockResolvedValue(ctx);
  mocks.requireSeller.mockResolvedValue({ sellerId: "seller-1" });
  mocks.listSellerProductsPage.mockResolvedValue({ products: [{ id: "p1", slug: "one" }, { id: "p2", slug: null }], total: 2, page: 1, pages: 1 });
  mocks.countSellerProductsByTab.mockResolvedValue({ all: 2 });
  mocks.listSellerProductCategories.mockResolvedValue([]);
  mocks.loadProductLinkStores.mockResolvedValue({ candidates: [] });
  mocks.productStoreLinks.mockResolvedValue(new Map([["p1", "https://shop.example/one"]]));
  mocks.loadProductViewStats.mockResolvedValue(null);
});

describe("VendorProductsData", () => {
  it("shows the page before the store check answers, and reads no product until it passes", async () => {
    let pass!: (value: typeof ctx) => void;
    mocks.loadProductStorePage.mockReturnValue(new Promise((resolve) => (pass = resolve)));

    const { section } = await render();
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (const read of listReads) expect(read).not.toHaveBeenCalled();

    pass(ctx);
    await section.list;
    for (const read of listReads) expect(read).toHaveBeenCalledTimes(1);
  });

  it("reads with the checked account and store, and adds each product's store link", async () => {
    const { section } = await render();
    expect((await section.list)?.products.map((p) => p.storeUrl)).toEqual(["https://shop.example/one", null]);
    expect(mocks.loadProductStorePage).toHaveBeenCalledWith("store-1", "products.view");
    expect(mocks.listSellerProductsPage.mock.calls[0]!.slice(0, 2)).toEqual(["seller-1", "in-store-1"]);
    expect(mocks.countSellerProductsByTab).toHaveBeenCalledWith("seller-1", "in-store-1");
    expect(mocks.listSellerProductCategories).toHaveBeenCalledWith({ sellerId: "seller-1", storeId: "store-1" }, "in-store-1", "ar");
  });

  it("answers a refused store with the check's own error, not the link read's, and reads nothing", async () => {
    const notFound = new Error("NEXT_HTTP_ERROR_FALLBACK;404");
    mocks.loadProductStorePage.mockRejectedValue(notFound);
    mocks.loadProductLinkStores.mockRejectedValue(new Error("link stores"));

    const { section, throwReadErrors } = await render();
    await expect(throwReadErrors()).rejects.toBe(notFound);
    expect(await Promise.all([section.list, section.counts, section.categories])).toEqual([null, null, null]);
    for (const read of listReads) expect(read).not.toHaveBeenCalled();
  });

  it("throws a failed read on the server, so the error page still shows", async () => {
    const failed = new Error("database");
    mocks.countSellerProductsByTab.mockRejectedValue(failed);
    await expect((await render()).throwReadErrors()).rejects.toBe(failed);
  });

  it("lists the account catalog for a seller with no store", async () => {
    const { section } = await render(null);
    await section.list;
    expect(mocks.loadProductStorePage).not.toHaveBeenCalled();
    expect(mocks.listSellerProductsPage.mock.calls[0]!.slice(0, 2)).toEqual(["seller-1", undefined]);
  });
});
