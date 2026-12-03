import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Server actions a shopper can call with any arguments (security review,
 * 2026-12-03): the product of a review, the owner of a wishlist and the size of
 * a return come from the shopper's own rows, never from what the browser sends.
 */
const USER = "11111111-1111-4111-8111-111111111111";
const ORDER = "22222222-2222-4222-8222-222222222222";
const ITEM = "33333333-3333-4333-8333-333333333333";
const PRODUCT = "44444444-4444-4444-8444-444444444444";
const SELLER = "55555555-5555-4555-8555-555555555555";
const OTHER = "99999999-9999-4999-8999-999999999999";

const fake = vi.hoisted(() => ({ writes: [] as { table: string; values: unknown }[], wishlist: null as { id: string } | null, itemsRead: 0 }));

vi.mock("@workspace/db", async (original) => {
  const real = await original<typeof import("@workspace/db")>();
  const item = { id: ITEM, orderId: ORDER, productId: PRODUCT, sellerId: SELLER, productName: "Cup", price: "100.00", quantity: 3, isReturned: false };
  const order = { id: ORDER, userId: USER, status: "delivered", deliveredAt: new Date().toISOString(), orderItems: [item] };
  const write = (table: object) => {
    const entry = { table: (table as Record<symbol, string>)[Symbol.for("drizzle:Name")]!, values: null as unknown };
    const chain = {
      set: (v: unknown) => ((entry.values = v), chain),
      values: (v: unknown) => ((entry.values = v), chain),
      where: () => chain,
      returning: () => chain,
      then: (ok: (v: unknown) => unknown) => (fake.writes.push(entry), Promise.resolve([{ id: "row" }]).then(ok)),
    };
    return chain;
  };
  const db = {
    insert: write,
    update: write,
    query: {
      orders: { findFirst: async () => order },
      orderItems: { findFirst: async () => ({ ...item, order }) },
      reviews: { findFirst: async () => undefined },
      wishlists: {
        // Only the shopper's own wishlist is found, and only when the query asks for its owner.
        findFirst: async ({ where }: { where: never }) =>
          real.db.select().from(real.wishlists).where(where).toSQL().params.includes(USER) ? (fake.wishlist ?? undefined) : { id: OTHER },
      },
      wishlistItems: { findMany: async () => (fake.itemsRead++, [{ id: "someone's item" }]) },
    },
  };
  return { ...real, db };
});
vi.mock("@/actions/auth", () => ({ getUser: async () => ({ user: { id: USER } }) }));
vi.mock("@/lib/get-current-user-id", () => ({ getCurrentUserId: async () => USER }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { createReview } = await import("@/actions/reviews");
const { getWishlistItems } = await import("@/actions/wishlist");
const { initiateReturn } = await import("@/actions/returns");

beforeEach(() => {
  fake.writes.length = 0;
  fake.wishlist = null;
  fake.itemsRead = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("shopper actions", () => {
  it("a review goes on the product that was bought, not the one the browser names", async () => {
    const input = { orderId: ORDER, orderItemId: ITEM, productId: OTHER, sellerId: OTHER, rating: 1, isAnonymous: false };
    expect(await createReview(input)).toMatchObject({ success: true });
    expect(fake.writes[0]).toMatchObject({ table: "reviews", values: { productId: PRODUCT, sellerId: SELLER, orderItemId: ITEM } });
  });

  it("only the owner reads a wishlist", async () => {
    expect(await getWishlistItems(OTHER)).toMatchObject({ success: false });
    expect(fake.itemsRead).toBe(0);
    fake.wishlist = { id: "mine" };
    expect(await getWishlistItems("mine")).toMatchObject({ success: true, data: [{}] });
    expect(await getWishlistItems()).toMatchObject({ success: true, data: [{}] });
    fake.wishlist = null;
    expect(await getWishlistItems()).toEqual({ success: true, data: [] });
  });

  it("a return is for whole items the order has, each once", async () => {
    const line = (quantity: number) => ({ orderItemId: ITEM, quantity, reason: "other" as const, condition: "new" });
    for (const items of [[line(-2)], [line(0)], [line(1.5)], [line(Number.NaN)], [line(4)], [line(2), line(2)], []]) {
      expect(await initiateReturn({ orderId: ORDER, items })).toMatchObject({ success: false });
    }
    expect(fake.writes).toEqual([]);
    expect(await initiateReturn({ orderId: ORDER, items: [line(2)] })).toMatchObject({ success: true });
    expect(fake.writes[0]).toMatchObject({ table: "returns", values: { userId: USER, totalAmount: "200" } });
  });

  it("nothing that trusts its caller is a server action", () => {
    const source = (file: string) => readFileSync(path.resolve(__dirname, "../actions", file), "utf8");
    // It writes to any user: plain server code only (lib/create-notification.server.ts).
    expect(source("notifications.ts")).not.toContain("createNotification");
    expect(source("coupons.ts")).not.toMatch(/recordCouponUsage|getSellerCoupons/);
    expect(source("order.ts")).not.toContain("initiateReturn");
    expect(source("reviews.ts")).not.toContain("getProductReviews");
  });
});
