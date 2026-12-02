import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SouqCategoryNode } from "@workspace/lib/souq";
import type { SouqProductCard, SouqStore } from "@workspace/lib/souq/server";
import { souqCardPhotos } from "@/lib/souq/souq-home.lib";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";

const lang = vi.hoisted(() => ({ current: "ar" as "ar" | "en" }));

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return {
    ...actual,
    useTranslations: (namespace: string) =>
      actual.createTranslator({ locale: lang.current, messages: lang.current === "ar" ? ar : en, namespace } as never),
  };
});

const { SouqHomeHero } = await import("./souq-home-hero");
const { SouqHomeDealsBand } = await import("./souq-home-deals-band");
const { SouqHomeCircles } = await import("./souq-home-circles");
const { SouqHomeQuads } = await import("./souq-home-quads");
const { SouqHomeBestSellers } = await import("./souq-home-best-sellers");
const { SouqHomeStores } = await import("./souq-home-stores");
const { SouqHomeSellerBand } = await import("./souq-home-seller-band");

beforeAll(() => vi.stubEnv("NEXT_PUBLIC_SUPABASE_PROJECT_ID", "sakwqwocbccpyrmwjowq"));
afterAll(() => vi.unstubAllEnvs());

const card = (id: string, over: Partial<SouqProductCard> = {}): SouqProductCard => ({
  id,
  storeId: "s1",
  storeName: "Ward",
  storeSubdomain: "ward",
  slug: `slug-${id}`,
  name: `Product ${id}`,
  imageKey: `seller/${id}.jpg`,
  price: 80,
  listPrice: 100,
  discountPercent: 20,
  rating: null,
  reviewCount: 0,
  inStock: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  orderCount30d: 0,
  ...over,
});

const dept = (id: string, count: number): SouqCategoryNode => ({
  id,
  parentId: null,
  slug: id,
  name: id,
  nameAr: `قسم-${id}`,
  imageUrl: null,
  image: { key: `seller/${id}.jpg`, bucket: "products" },
  directCount: count,
  totalCount: count,
  children: [],
});

const store: SouqStore = {
  id: "s1",
  name: "Ward",
  subdomain: "ward",
  logoUrl: null,
  bannerUrl: null,
  description: null,
  customDomain: null,
  defaultLocale: "ar",
  productCount: 24,
  createdAt: "2026-03-04T10:00:00.000Z",
};

const eagerCount = (html: string) => (html.match(/loading="eager"/g) ?? []).length;

describe("SouqHomeHero", () => {
  // Built in the test: the Storage env is stubbed in beforeAll.
  const photos = () => souqCardPhotos([card("1"), card("2"), card("3")], "ar", 3);

  it("loads only the first photo eagerly, with the discount badges", () => {
    lang.current = "ar";
    const html = renderToStaticMarkup(
      <SouqHomeHero locale="ar" departments={[dept("a", 9)]} photos={photos()} dealsCount="570+" hasDeals />,
    );
    expect(eagerCount(html)).toBe(1);
    expect(html).toMatch(/fetchpriority="high"/i);
    expect(html).toContain("تسوّق من متاجر مصرية في مكان واحد");
    expect(html).toContain('href="/deals"');
    // The count is isolated left-to-right so "570+" never reads "+570".
    expect(html).toContain("⁦570+⁩ منتج بخصم");
    expect(html).toContain("−20%");
    expect(html).toContain("قسم-a");
  });

  it("drops the deals button and tile when there are no deals", () => {
    lang.current = "en";
    const html = renderToStaticMarkup(
      <SouqHomeHero locale="en" departments={[]} photos={[]} dealsCount={null} hasDeals={false} />,
    );
    expect(html).not.toContain("/en/deals");
    expect(html).not.toContain("on sale");
    expect(html).toContain("Sell on Tallaby Souq");
  });
});

describe("SouqHomeDealsBand", () => {
  it("shows today's deals with no countdown, lazily, and nothing when empty", () => {
    lang.current = "ar";
    const html = renderToStaticMarkup(<SouqHomeDealsBand cards={[card("1"), card("2")]} locale="ar" />);
    expect(html).toContain("عروض اليوم");
    expect(html).not.toContain("تتجدد");
    expect(eagerCount(html)).toBe(0);
    expect(renderToStaticMarkup(<SouqHomeDealsBand cards={[]} locale="ar" />)).toBe("");
  });
});

describe("SouqHomeCircles and quads", () => {
  it("shows each department with its photo and count, and nothing when empty", () => {
    lang.current = "ar";
    const html = renderToStaticMarkup(<SouqHomeCircles departments={[dept("a", 12)]} locale="ar" />);
    expect(html).toContain('href="/c/a"');
    expect(html).toContain("%2Fproducts%2Fseller%2Fa.jpg");
    expect(html).toContain(">12<");
    expect(renderToStaticMarkup(<SouqHomeCircles departments={[]} locale="ar" />)).toBe("");
    expect(renderToStaticMarkup(<SouqHomeQuads quads={[]} />)).toBe("");
  });
});

describe("SouqHomeBestSellers", () => {
  it("renders every tab's panel on the server and shows only the first", () => {
    lang.current = "ar";
    const html = renderToStaticMarkup(
      <SouqHomeBestSellers
        locale="ar"
        tabs={[
          { id: "all", label: "الكل", cards: [card("1")], moreHref: null },
          { id: "a", label: "قسم-a", cards: [card("2")], moreHref: "/c/a?sort=best_selling" },
          { id: "b", label: "قسم-b", cards: [], moreHref: "/c/b?sort=best_selling" },
        ]}
      />,
    );
    expect(html).toContain("الأكثر طلبًا هذا الشهر");
    expect((html.match(/role="tab"/g) ?? []).length).toBe(2);
    expect((html.match(/role="tabpanel"/g) ?? []).length).toBe(2);
    expect((html.match(/hidden=""/g) ?? []).length).toBe(1);
    expect(html).toContain("/c/a?sort=best_selling");
    expect(html).not.toContain("قسم-b");
  });

  it("has no tab bar when only «All» has cards", () => {
    const html = renderToStaticMarkup(
      <SouqHomeBestSellers locale="ar" tabs={[{ id: "all", label: "الكل", cards: [card("1")], moreHref: null }]} />,
    );
    expect(html).not.toContain('role="tab');
  });
});

describe("SouqHomeStores and the seller band", () => {
  it("links each store card once, with its thumbs, and the stores index", () => {
    lang.current = "en";
    const thumbs = [{ key: "t1", image: { src: "https://sakwqwocbccpyrmwjowq.supabase.co/x.jpg", optimized: true } }];
    const html = renderToStaticMarkup(<SouqHomeStores locale="en" stores={[{ store, thumbs }]} />);
    expect(html).toContain('href="/en/s/ward"');
    expect(html).toContain('href="/en/stores"');
    expect(html).toContain("<bdi");
    expect(html).toContain("24 products");
    expect(renderToStaticMarkup(<SouqHomeStores locale="en" stores={[]} />)).toBe("");
  });

  it("sends sellers to sign-up", () => {
    lang.current = "ar";
    const html = renderToStaticMarkup(<SouqHomeSellerBand />);
    expect(html).toContain("ابدأ البيع");
    expect(html).toContain("signup");
  });
});
