import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The pages that moved under their store in F-145d part 2 (coupons, automatic
 * discounts, email campaigns, subscribers, reviews): a foreign store is a 404
 * before any data loads, and the loader gets the checked store from the
 * address, never from the query.
 */
const STORE = "22222222-2222-4222-8222-222222222222";
const state = vi.hoisted(() => ({ foreign: false, loaded: [] as string[] }));
// A data component that only records it was rendered (hoisted with the mocks below).
const loader = vi.hoisted(() => (name: string) => () => {
  state.loaded.push(name);
  return null;
});

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
// Layout only: the real components pull in the browser Supabase client.
vi.mock("@/components/seller-ui", () => ({
  PageContainer: (props: { children?: unknown }) => props.children,
  PageHeader: () => null,
}));
vi.mock("@/lib/stores/store-page.server", () => {
  const loadStorePageAccess = async (storeId: string) => {
    if (state.foreign) throw new Error("NEXT_NOT_FOUND");
    return { id: storeId, sellerId: "seller", name: "Store", subdomain: "store", isPrimary: true, status: "active" };
  };
  // Pages a staff member may open (F-09d) check a permission first; the owner path is the same.
  return {
    loadStorePageAccess,
    loadStorePageAccessFor: async (storeId: string) => ({
      actor: { kind: "owner", permissions: ["customers.view", "marketing.view", "products.edit"] },
      store: await loadStorePageAccess(storeId),
    }),
  };
});
vi.mock("@/app/[locale]/(main)/coupons/_components/coupons.data", () => ({ CouponsData: loader("coupons") }));
vi.mock("@/app/[locale]/(main)/marketing/discounts/discount-rules.data", () => ({ DiscountRulesData: loader("discounts") }));
vi.mock("@/app/[locale]/(main)/marketing/emails/email-campaigns.data", () => ({ EmailCampaignsData: loader("emails") }));
vi.mock("@/app/[locale]/(main)/marketing/subscribers/subscribers.data", () => ({ SubscribersData: loader("subscribers") }));
vi.mock("@/app/[locale]/(main)/reviews/vendor-reviews.data", () => ({ VendorReviewsData: loader("reviews") }));
// Skeletons only (their modules import server actions, which need the Supabase env).
vi.mock("@/app/[locale]/(main)/reviews/reviews.chunks", () => ({ VendorReviewsSkeleton: () => null }));
vi.mock("@/app/[locale]/(main)/coupons/_components/coupons.skeleton", () => ({ CouponsSkeleton: () => null }));

type Element = ReactElement<Record<string, unknown> & { children?: unknown }>;
type Page = (props: { params: Promise<{ storeId: string }>; searchParams: Promise<Record<string, string>> }) => unknown;

/** The page's streamed part: the first element in the static shell whose component name ends in "Content". */
function findContent(node: unknown): Element | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findContent(child);
      if (found) return found;
    }
    return null;
  }
  const element = node as Element;
  if (typeof element.type === "function" && element.type.name.endsWith("Content")) return element;
  return findContent(element.props?.children);
}

async function renderContent(Page: Page, searchParams: Record<string, string> = {}): Promise<Element> {
  const shell = Page({ params: Promise.resolve({ storeId: STORE }), searchParams: Promise.resolve(searchParams) });
  const content = findContent(shell);
  if (!content) throw new Error("no streamed content found");
  return (content.type as (props: unknown) => Promise<Element>)(content.props);
}

/** The page's data component, inside the provider that knows what the person may do (F-196). */
const dataOf = (element: Element) => element.props.children as Element;

const PAGES: [string, () => Promise<{ default: Page }>][] = [
  ["coupons", () => import("./coupons/page") as Promise<{ default: Page }>],
  ["discounts", () => import("./marketing/discounts/page") as Promise<{ default: Page }>],
  ["emails", () => import("./marketing/emails/page") as Promise<{ default: Page }>],
  ["subscribers", () => import("./subscribers/page") as Promise<{ default: Page }>],
  ["reviews", () => import("./reviews/page") as Promise<{ default: Page }>],
];

describe("pages moved under the store (F-145d part 2)", () => {
  beforeEach(() => {
    state.foreign = false;
    state.loaded = [];
  });

  it.each(PAGES)("%s 404s a store that is not the seller's, before any data", async (_name, load) => {
    state.foreign = true;
    const { default: Page } = await load();
    await expect(renderContent(Page)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(state.loaded).toEqual([]);
  });

  it.each(PAGES)("%s loads the store in the address", async (_name, load) => {
    const { default: Page } = await load();
    const element = await renderContent(Page, { store: "33333333-3333-4333-8333-333333333333", page: "2" });
    expect(dataOf(element).props.storeId).toBe(STORE);
  });

  it("keeps the subscribers query (search, status, page)", async () => {
    const { default: Page } = await import("./subscribers/page");
    const element = await renderContent(Page as Page, { q: "mona", status: "active", page: "2" });
    expect(dataOf(element).props).toMatchObject({ storeId: STORE, query: "mona", status: "active", page: "2" });
  });
});
