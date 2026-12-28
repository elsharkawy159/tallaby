import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STAFF, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * The store's reviews list for staff (F-09d): a member with products.view
 * reads the OWNER's reviews of that store; anyone else reads nothing.
 */

let world: World = defaultWorld();
const q = vi.hoisted(() => ({ where: [] as unknown[], userColumns: [] as unknown[], storeOwnedBy: vi.fn(async (sellerId: string, storeId: string) => sellerId === "11111111-1111-4111-8111-111111111111" && storeId === "44444444-4444-4444-8444-444444444444") }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@/actions/auth", () => ({ getUser: async () => (world.session ? { user: { id: world.session } } : null) }));
vi.mock("@workspace/db", () => ({
  db: {
    query: {
      reviews: {
        findMany: async (args: { where: unknown; with: { user: { columns: unknown } } }) => {
          q.where.push(args.where);
          q.userColumns.push(args.with.user.columns);
          return [];
        },
      },
    },
  },
  reviews: { sellerId: "reviews.seller_id", reviewType: "reviews.review_type", rating: "reviews.rating", productId: "reviews.product_id", createdAt: "reviews.created_at" },
  reviewComments: { sellerId: "review_comments.seller_id" },
  products: {},
}));
vi.mock("drizzle-orm", () => ({
  eq: (col: string, val: unknown) => ({ eq: [col, val] }),
  and: (...conds: unknown[]) => ({ and: conds }),
  desc: vi.fn(),
  sql: vi.fn(),
  gte: vi.fn(),
}));
vi.mock("@/lib/products/product-store.server", () => ({ requireStoreProduct: vi.fn() }));
vi.mock("@workspace/lib/stores/scope/server", () => ({ storeOwnedBy: q.storeOwnedBy }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("@/lib/reviews/review-in-store.server", () => ({ reviewInStore: (storeId: string) => ({ inStore: storeId }) }));

const { getSellerReviews } = await import("@/actions/reviews");

beforeEach(() => {
  world = defaultWorld();
  q.where = [];
  q.userColumns = [];
});

describe("getSellerReviews with a store", () => {
  it("the owner reads their own store's reviews (unchanged)", async () => {
    expect(await getSellerReviews({ storeId: STORE })).toEqual({ success: true, data: [] });
    expect(q.where).toEqual([{ and: [{ eq: ["reviews.seller_id", OWNER] }, { inStore: STORE }] }]);
  });

  for (const role of ["products", "orders", "website", "manager"]) {
    it(`a ${role} member (products.view) reads the OWNER's reviews of this store`, async () => {
      asStaff(world, role);
      expect(await getSellerReviews({ storeId: STORE })).toEqual({ success: true, data: [] });
      expect(q.where).toEqual([{ and: [{ eq: ["reviews.seller_id", OWNER] }, { inStore: STORE }] }]);
      expect(q.storeOwnedBy).not.toHaveBeenCalledWith(STAFF, STORE);
    });
  }

  it("sends a reviewer's email only to who may see customers (spec T9)", async () => {
    await getSellerReviews({ storeId: STORE });
    for (const role of ["products", "manager"]) {
      asStaff(world, role);
      await getSellerReviews({ storeId: STORE });
    }
    expect(q.userColumns.map((columns) => (columns as { email: boolean }).email)).toEqual([true, false, true]);
  });

  it("reads nothing for a member of another store or a removed member", async () => {
    for (const [store, status] of [[OWNER_STORE_2, "active"], [STORE, "removed"]] as const) {
      asStaff(world, "products", store, status);
      expect(await getSellerReviews({ storeId: STORE })).toMatchObject({ success: false });
    }
    expect(q.where).toEqual([]);
  });
});
