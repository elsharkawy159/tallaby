import { beforeEach, describe, expect, it, vi } from "vitest";

/** `getCodeProduct` (F-119b) answers only for the request host's store. */
const mocks = vi.hoisted(() => ({ getCartScope: vi.fn(), getProducts: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/storefront.server", () => ({ getCartScope: mocks.getCartScope }));
vi.mock("@/lib/products/product-list.server", () => ({ getProducts: mocks.getProducts }));
vi.mock("./store-data.server", () => ({}));

const { getCodeProduct } = await import("@/actions/code-product");

const ID = "11111111-1111-4111-8111-111111111111";
const row = (over: Record<string, unknown> = {}) => ({ id: ID, title: "Mug", slug: "mug", price: { base: 10, list: 10, final: 10 }, quantity: "3", trackStock: true, productVariants: [], ...over });
const answer = (...rows: unknown[]) => mocks.getProducts.mockResolvedValue({ success: true, data: rows });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCartScope.mockResolvedValue({ storeId: "store-a", sellerId: "seller-a", currency: "EGP" });
});

describe("getCodeProduct", () => {
  it("reads the product of the host's store only", async () => {
    answer(row());
    expect(await getCodeProduct(ID)).toEqual({ href: "/products/mug", needsChoice: false, inStock: true });
    expect(mocks.getProducts).toHaveBeenCalledWith({ sellerId: "seller-a", storeId: "store-a", locale: "en", productIds: [ID], limit: 1 });
  });

  it("needs its page for variants and for a minimum", async () => {
    answer(row({ productVariants: [{ id: "v" }], quantity: "0" }));
    expect(await getCodeProduct(ID)).toMatchObject({ needsChoice: true });
    answer(row({ minOrderQuantity: 5 }));
    expect(await getCodeProduct(ID)).toMatchObject({ needsChoice: true, inStock: false });
  });

  it("is null for a product the store doesn't show, a bad id, or no store host, without reading more", async () => {
    answer();
    expect(await getCodeProduct(ID)).toBeNull();
    mocks.getProducts.mockClear();
    expect(await getCodeProduct("p1' or 1=1")).toBeNull();
    expect(await getCodeProduct({ id: ID } as unknown as string)).toBeNull();
    mocks.getCartScope.mockResolvedValue(null);
    expect(await getCodeProduct(ID)).toBeNull();
    expect(mocks.getProducts).not.toHaveBeenCalled();
  });
});
