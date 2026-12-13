import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Pending carts under its store (F-145d): a foreign store is a 404 before
 * anything else, and the first top-up lock (ROADMAP.md F-68) means
 * placeholders with no cart query.
 */
const STORE = "22222222-2222-4222-8222-222222222222";
const state = vi.hoisted(() => ({ locked: true, dataRendered: false, foreign: false }));

vi.mock("@/lib/auth/require-seller.server", () => ({
  currentOrderLock: async () => ({ activated: !state.locked, ordersLocked: state.locked, firstOrderId: null, pendingReview: false, grace: null }),
}));
vi.mock("@/lib/stores/store-page.server", () => ({
  loadStorePageAccess: async (storeId: string) => {
    if (state.foreign) throw new Error("NEXT_NOT_FOUND");
    return { id: storeId, sellerId: "seller", name: "Store", subdomain: "store", isPrimary: true, status: "active" };
  },
}));
vi.mock("@/components/orders/orders-locked", () => ({ OrdersLocked: () => null }));
vi.mock("@/app/[locale]/(main)/orders/pending-carts/pending-carts.data", () => ({
  PendingCartsData: () => {
    state.dataRendered = true;
    return null;
  },
}));

type Element = ReactElement<Record<string, unknown> & { children: Element }>;

/** The page is a static shell: its Suspense child checks the store and the lock, then reads the URL. */
async function renderContent(searchParams: Promise<unknown>): Promise<Element> {
  const { default: Page } = await import("./page");
  const shell = Page({ params: Promise.resolve({ storeId: STORE }), searchParams: searchParams as never }) as Element;
  const child = shell.props.children;
  return (child.type as (props: unknown) => Promise<Element>)(child.props);
}

describe("Pending carts page", () => {
  beforeEach(() => {
    state.dataRendered = false;
    state.foreign = false;
  });

  it("404s a store that is not the seller's, before the lock or the data", async () => {
    state.foreign = true;
    state.locked = false;
    await expect(renderContent(Promise.resolve({}))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(state.dataRendered).toBe(false);
  });

  it("shows the locked placeholders, without touching the search params or the data", async () => {
    state.locked = true;
    const { OrdersLocked } = await import("@/components/orders/orders-locked");
    const unread = Promise.reject(new Error("must not be read"));
    unread.catch(() => {});
    const element = await renderContent(unread);
    expect(element.type).toBe(OrdersLocked);
    expect(state.dataRendered).toBe(false);
  });

  it("renders the list of the store in the address when unlocked", async () => {
    state.locked = false;
    const element = await renderContent(Promise.resolve({ store: "abc", page: "2" }));
    const { PendingCartsData } = await import("@/app/[locale]/(main)/orders/pending-carts/pending-carts.data");
    const suspense = element.props.children;
    expect(suspense.props.children.type).toBe(PendingCartsData);
    // The store comes from the checked address, never from `?store=`.
    expect(suspense.props.children.props.storeId).toBe(STORE);
    expect(suspense.props.children.props.searchParams).toMatchObject({ page: "2" });
  });
});
