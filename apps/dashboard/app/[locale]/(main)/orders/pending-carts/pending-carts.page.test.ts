import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The first top-up lock (ROADMAP.md F-68): locked means placeholders, and no cart query runs. */
const state = vi.hoisted(() => ({ locked: true, dataRendered: false }));

vi.mock("@/lib/auth/require-seller.server", () => ({
  currentOrderLock: async () => ({ activated: !state.locked, ordersLocked: state.locked, firstOrderId: null, pendingReview: false, grace: null }),
}));
vi.mock("@/components/orders/orders-locked", () => ({ OrdersLocked: () => null }));
vi.mock("./pending-carts.data", () => ({
  PendingCartsData: () => {
    state.dataRendered = true;
    return null;
  },
}));

type Element = ReactElement<Record<string, unknown> & { children: Element }>;

/** The page is a static shell: its Suspense child does the lock check and reads the URL. */
async function renderContent(searchParams: Promise<unknown>): Promise<Element> {
  const { default: Page } = await import("./page");
  const shell = Page({ searchParams: searchParams as never }) as Element;
  const child = shell.props.children;
  return (child.type as (props: unknown) => Promise<Element>)(child.props);
}

describe("Pending carts page lock", () => {
  beforeEach(() => {
    state.dataRendered = false;
  });

  it("shows the locked placeholders, without touching the search params or the data", async () => {
    state.locked = true;
    const { OrdersLocked } = await import("@/components/orders/orders-locked");
    const unread = Promise.reject(new Error("must not be read"));
    unread.catch(() => {});
    const element = await renderContent(unread);
    expect(element.type).toBe(OrdersLocked);
    expect(JSON.stringify(element.props)).not.toContain("store");
    expect(state.dataRendered).toBe(false);
  });

  it("renders the list when unlocked", async () => {
    state.locked = false;
    const element = await renderContent(Promise.resolve({ store: "abc", page: "2" }));
    const { PendingCartsData } = await import("./pending-carts.data");
    const suspense = element.props.children;
    expect(suspense.props.children.type).toBe(PendingCartsData);
    // The store is the sidebar's, never the URL's (owner, 2026-11-29).
    expect(suspense.props.children.props).not.toHaveProperty("storeId");
    expect(suspense.props.children.props.searchParams).toMatchObject({ page: "2" });
  });
});
