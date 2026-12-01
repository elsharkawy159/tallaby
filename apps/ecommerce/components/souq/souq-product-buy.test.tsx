import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SouqBuyOption } from "@/lib/souq/souq-product.lib";
import en from "../../messages/en.json";

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return {
    ...actual,
    useTranslations: (namespace: string) => actual.createTranslator({ locale: "en", messages: en, namespace } as never),
  };
});

const { SouqProductBuy } = await import("./souq-product-buy.client");

const option = (overrides: Partial<SouqBuyOption> = {}): SouqBuyOption => ({
  id: null,
  label: "",
  price: 80,
  listPrice: 100,
  discountPercent: 20,
  stock: { kind: "in" },
  maxQuantity: null,
  ...overrides,
});

const STORE_HREF = "https://ward.tallaby.com/products/red-dress";

const render = (options: SouqBuyOption[], minQuantity = 1) =>
  renderToStaticMarkup(
    <SouqProductBuy options={options} defaultOptionIndex={0} minQuantity={minQuantity} storeHref={STORE_HREF} storeName="Ward" locale="en" />,
  );

describe("SouqProductBuy", () => {
  it("links both buttons to the store's product page in a new tab, nofollow", () => {
    const html = render([option()]);
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toContain(`href="${STORE_HREF}"`);
      expect(link).toContain('target="_blank"');
      expect(link).toMatch(/rel="[^"]*\bnofollow\b[^"]*"/);
      expect(link).toMatch(/rel="[^"]*\bnoopener\b[^"]*"/);
    }
    expect(html).toContain("Buy now ↗");
    expect(html).toContain("Add to cart ↗");
    expect(html).toContain("In stock");
  });

  it("disables both buttons when out of stock", () => {
    const html = render([option({ stock: { kind: "out" } })]);
    expect(html).not.toContain(STORE_HREF);
    expect(html.match(/<button[^>]*disabled=""[^>]*>(Buy now|Add to cart) ↗<\/button>/g)).toHaveLength(2);
    expect(html).toContain("Out of stock");
  });

  it("is out of stock when the stock can't reach the minimum", () => {
    const html = render([option({ maxQuantity: 2 })], 3);
    expect(html).not.toContain(STORE_HREF);
    expect(html).toContain("Out of stock");
    expect(html).toContain("Minimum order: 3");
  });

  it("shows only N left and starts the quantity at the minimum", () => {
    const html = render([option({ stock: { kind: "low", count: 3 }, maxQuantity: 3 })], 2);
    expect(html).toContain("Only 3 left");
    expect(html).toMatch(/<output[^>]*>2<\/output>/);
  });

  it("lists variants only when there is a choice", () => {
    expect(render([option()])).not.toContain("Choose an option");
    const html = render([option({ id: "v1", label: "Red" }), option({ id: "v2", label: "Blue", stock: { kind: "out" } })]);
    expect(html).toContain("Choose an option");
    expect(html).toContain("Red");
    expect(html).toContain("Blue");
  });
});
