import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type DirectoryStore, REAL_STORES_MAX, selectTopStores } from "@/lib/marketing/store-directory.lib";
import { RealStoresCarousel, TWO_ROWS_FROM } from "./real-stores-carousel";

const stores = (count: number): DirectoryStore[] =>
  Array.from({ length: count }, (_, i) => ({
    name: `Store ${i}`,
    url: `https://s${i}.example`,
    logoUrl: `https://cdn.example/${i}.png`,
    industry: null,
    productCount: 20,
    heroImageUrl: `https://cdn.example/${i}.jpg`,
    activated: true,
    orderCount: 0,
  }));
const labels = { kicker: "K", title: "Real stores", body: "B", visit: "Visit", pause: "Pause", play: "Play" };
const render = (count: number, locale = "en") => renderToStaticMarkup(<RealStoresCarousel stores={stores(count)} labels={labels} locale={locale} />);
const rows = (html: string) => html.match(/store-marquee-track/g)?.length ?? 0;

describe("RealStoresCarousel", () => {
  it("splits into two rows only with enough stores, and hides without any", () => {
    expect(rows(render(TWO_ROWS_FROM - 1))).toBe(1);
    expect(rows(render(TWO_ROWS_FROM))).toBe(2);
    expect(render(0)).toBe("");
  });

  it("gives each store one reachable link; the copies that close the loop are hidden", () => {
    const html = render(3);
    const links = html.match(/<a [^>]*href="https:\/\/s0\.example"[^>]*>/g) ?? [];
    expect(links.filter((link) => !link.includes('tabindex="-1"'))).toHaveLength(1);
    // An even number of equal copies, so sliding by half its width loops without a jump.
    expect(links.length % 2).toBe(0);
    expect(links.length * 3).toBeGreaterThanOrEqual(20);
  });

  it("moves the first row the way the page reads", () => {
    expect(render(3, "en")).not.toContain("data-reverse");
    expect(render(3, "ar")).toContain("data-reverse");
  });

  it("takes more stores than the home grid", () => {
    expect(selectTopStores(stores(30), REAL_STORES_MAX)).toHaveLength(REAL_STORES_MAX);
  });
});
