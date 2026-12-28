import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  requireProductStore: vi.fn(),
  requireStoreProduct: vi.fn(),
  storeRequiresProductWeight: vi.fn(),
}));

vi.mock("@/actions/products", () => ({ createProduct: mocks.createProduct, updateProduct: mocks.updateProduct }));
vi.mock("@/lib/products/product-store.server", () => ({
  requireProductStore: mocks.requireProductStore,
  requireStoreProduct: mocks.requireStoreProduct,
}));
vi.mock("@workspace/lib/products/weight/server", () => ({ storeRequiresProductWeight: mocks.storeRequiresProductWeight }));

import { createProductFromForm, updateProductFromForm } from "./product-save.server";

const STORE = "11111111-1111-4111-8111-111111111111";
const PRODUCT = "22222222-2222-4222-8222-222222222222";
const SELLER = "33333333-3333-4333-8333-333333333333";

const noWeight = { categoryKind: "physical", dimensions: { weightUnit: "g" } } as never;
const withWeight = { categoryKind: "physical", dimensions: { weight: 500, weightUnit: "g" } } as never;
const digital = { categoryKind: "digital" } as never;

describe("product form save and weight (F-150f)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireProductStore.mockResolvedValue({ seller: { sellerId: SELLER }, store: { id: STORE } });
    mocks.createProduct.mockResolvedValue({ success: true, data: { id: PRODUCT } });
    mocks.updateProduct.mockResolvedValue({ success: true, data: { id: PRODUCT } });
  });

  it("returns weight_required for a physical product with no weight while the store needs weight (create and edit)", async () => {
    mocks.storeRequiresProductWeight.mockResolvedValue(true);
    expect(await createProductFromForm(STORE, noWeight)).toEqual({ success: false, error: "weight_required", field: "dimensions.weight" });
    expect(await updateProductFromForm(STORE, PRODUCT, noWeight)).toEqual({ success: false, error: "weight_required", field: "dimensions.weight" });
    expect(mocks.createProduct).not.toHaveBeenCalled();
    expect(mocks.updateProduct).not.toHaveBeenCalled();
    // The store comes from the session check, never from the client.
    expect(mocks.storeRequiresProductWeight).toHaveBeenCalledWith(SELLER, STORE);
  });

  it("saves without weight while no rule reads weight", async () => {
    mocks.storeRequiresProductWeight.mockResolvedValue(false);
    expect(await createProductFromForm(STORE, noWeight)).toEqual({ success: true, data: { id: PRODUCT } });
    expect(await updateProductFromForm(STORE, PRODUCT, noWeight)).toEqual({ success: true, data: { id: PRODUCT } });
  });

  it("saves a product with a weight, a digital product and an edit without dimensions without reading the rules", async () => {
    mocks.storeRequiresProductWeight.mockResolvedValue(true);
    await createProductFromForm(STORE, withWeight);
    await createProductFromForm(STORE, digital);
    await updateProductFromForm(STORE, PRODUCT, { categoryKind: "physical" } as never);
    expect(mocks.createProduct).toHaveBeenCalledTimes(2);
    expect(mocks.updateProduct).toHaveBeenCalledTimes(1);
    expect(mocks.storeRequiresProductWeight).not.toHaveBeenCalled();
  });

  it("leaves an access error to the save itself", async () => {
    mocks.requireProductStore.mockRejectedValue(new Error("forbidden"));
    mocks.createProduct.mockResolvedValue({ success: false, error: "Unauthorized" });
    expect(await createProductFromForm(STORE, noWeight)).toEqual({ success: false, error: "Unauthorized" });
    expect(mocks.storeRequiresProductWeight).not.toHaveBeenCalled();
  });
});

describe("pressing Publish again after a lost answer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireProductStore.mockResolvedValue({ seller: { sellerId: SELLER }, store: { id: STORE } });
  });

  it("creates the product under the form's own id", async () => {
    mocks.createProduct.mockResolvedValue({ success: true, data: { id: PRODUCT } });
    expect(await createProductFromForm(STORE, withWeight, PRODUCT)).toEqual({ success: true, data: { id: PRODUCT } });
    expect(mocks.createProduct).toHaveBeenCalledWith(STORE, withWeight, { productId: PRODUCT });
    expect(mocks.requireStoreProduct).not.toHaveBeenCalled();
  });

  it("says so when the first press already made it, so the form saves into that one", async () => {
    mocks.createProduct.mockResolvedValue({ success: false, error: "duplicate key" });
    mocks.requireStoreProduct.mockResolvedValue({});
    expect(await createProductFromForm(STORE, withWeight, PRODUCT)).toEqual({ success: false, error: "already_created" });
    expect(mocks.requireStoreProduct).toHaveBeenCalledWith(STORE, PRODUCT, { staff: "products.manage" });
  });

  it("keeps the real error when nothing was made", async () => {
    mocks.createProduct.mockResolvedValue({ success: false, error: "SKU exists" });
    mocks.requireStoreProduct.mockRejectedValue(new Error("not_found"));
    expect(await createProductFromForm(STORE, withWeight, PRODUCT)).toEqual({ success: false, error: "SKU exists" });
  });
});
