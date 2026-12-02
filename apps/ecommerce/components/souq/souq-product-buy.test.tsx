import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { SouqBuyOption } from "@/lib/souq/souq-product.lib";
import type { SouqImageSrc } from "@/lib/souq/souq-image.lib";
import en from "../../messages/en.json";

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return {
    ...actual,
    useTranslations: (namespace: string) => actual.createTranslator({ locale: "en", messages: en, namespace } as never),
  };
});

const { SouqBuyBar, SouqBuyBox, SouqProductPrice, SouqProductProvider, SouqVariantPicker } = await import("./souq-product-buy.client");
const { SouqProductGallery } = await import("./souq-product-gallery.client");

const option = (overrides: Partial<SouqBuyOption> = {}): SouqBuyOption => ({
  id: null,
  label: "",
  price: 80,
  listPrice: 100,
  discountPercent: 20,
  stock: { kind: "in" },
  maxQuantity: null,
  images: [],
  ...overrides,
});

const photo = (name: string): SouqImageSrc => ({ src: `https://cdn.example.com/${name}.jpg`, optimized: false });

/** Souq's handoff route (F-118e): /go signs on the server, then the store adds to its cart. */
const BUY_NOW = "/en/go?s=ward&p=red-dress&q=1&buy=1";
const ADD_TO_CART = "/en/go?s=ward&p=red-dress&q=1";

/** The page's pieces inside one provider, as the product page renders them. */
const render = (options: SouqBuyOption[], { minQuantity = 1, index = 0, images = [photo("main")] } = {}) =>
  renderToStaticMarkup(
    <SouqProductProvider
      options={options}
      defaultOptionIndex={index}
      minQuantity={minQuantity}
      subdomain="ward"
      slug="red-dress"
      storeName="Ward"
      locale="en"
    >
      <SouqProductGallery images={images} name="Red dress" />
      <SouqProductPrice />
      <SouqVariantPicker />
      <SouqBuyBox>
        <p>policies</p>
      </SouqBuyBox>
      <SouqBuyBar />
    </SouqProductProvider>,
  );

const buyLinks = (html: string) => (html.match(/<a [^>]*>(Buy now|Add to cart) ↗<\/a>/g) ?? []);
const bar = (html: string) => html.slice(html.indexOf("data-souq-buy-bar"));

describe("Souq product buy box", () => {
  it("in stock: buy now and add to cart in the box and the bar open the handoff in a new tab, nofollow", () => {
    const html = render([option()]);
    const links = buyLinks(html);
    expect(links).toHaveLength(4);
    const href = (url: string) => `href="${url.replaceAll("&", "&amp;")}"`;
    expect(links.filter((link) => link.includes(href(BUY_NOW)) && link.includes("Buy now"))).toHaveLength(2);
    expect(links.filter((link) => link.includes(href(ADD_TO_CART)) && link.includes("Add to cart"))).toHaveLength(2);
    for (const link of links) {
      expect(link).toContain('target="_blank"');
      expect(link).toMatch(/rel="[^"]*\bnofollow\b[^"]*"/);
      expect(link).toMatch(/rel="[^"]*\bnoopener\b[^"]*"/);
      expect(link).not.toContain("v=");
    }
    expect(html).toContain('data-stock="in"');
    expect(html).toContain("In stock");
    expect(html).toContain("Save EGP 20");
    expect(html).toContain("Opens the product on Ward&#x27;s store in a new tab.");
    expect(html).toContain("<p>policies</p>");
  });

  it("out of stock: every buy button is disabled and nothing links to the store", () => {
    const html = render([option({ stock: { kind: "out" } })]);
    expect(buyLinks(html)).toHaveLength(0);
    expect(html.match(/<button[^>]*disabled=""[^>]*>(Buy now|Add to cart) ↗<\/button>/g)).toHaveLength(4);
    expect(html).toContain('data-stock="out"');
    expect(html).toContain("Out of stock");
  });

  it("is out of stock when the stock can't reach the minimum", () => {
    const html = render([option({ maxQuantity: 2 })], { minQuantity: 3 });
    expect(buyLinks(html)).toHaveLength(0);
    expect(html).toContain("Out of stock");
    expect(html).toContain("Minimum order: 3");
  });

  it("shows only N left and starts the quantity at the minimum", () => {
    const html = render([option({ stock: { kind: "low", count: 3 }, maxQuantity: 3 })], { minQuantity: 2 });
    expect(html).toContain("Only 3 left");
    // The quantity goes to the handoff.
    for (const link of buyLinks(html)) expect(link).toContain("q=2");
    expect(html).toMatch(/<output[^>]*>2<\/output>/);
  });

  it("a variant without stock: chip struck, buttons disabled, while another variant's handoff names it", () => {
    const variants = [option({ id: "v1", label: "Red" }), option({ id: "v2", label: "Blue", stock: { kind: "out" } })];
    const blue = render(variants, { index: 1 });
    expect(blue).toContain("Choose an option");
    expect(blue).toMatch(/<button[^>]*aria-pressed="true"[^>]*line-through[^>]*>Blue<\/button>/);
    expect(buyLinks(blue)).toHaveLength(0);
    expect(blue).toContain("Out of stock");

    const red = render(variants, { index: 0 });
    const links = buyLinks(red);
    expect(links).toHaveLength(4);
    for (const link of links) expect(link).toContain("v=v1&amp;q=1");
  });

  it("lists variants only when there is a choice", () => {
    expect(render([option()])).not.toContain("Choose an option");
  });
});

describe("Souq product gallery", () => {
  it("shows the product photos, the first one eager", () => {
    const html = render([option()], { images: [photo("main"), photo("side")] });
    expect(html).toContain("main.jpg");
    expect(html).toContain('loading="eager"');
    expect(html).toContain("data-souq-thumbs");
  });

  it("switches to the chosen variant's own photos, and keeps the product photos for a variant without any", () => {
    const variants = [option({ id: "v1", label: "Red", images: [photo("red-1"), photo("red-2")] }), option({ id: "v2", label: "Blue" })];
    const red = render(variants, { index: 0, images: [photo("main")] });
    const redGallery = red.slice(0, red.indexOf("</section>"));
    expect(redGallery).toContain("red-1.jpg");
    expect(redGallery).toContain("red-2.jpg");
    expect(redGallery).not.toContain("main.jpg");

    const blue = render(variants, { index: 1, images: [photo("main")] });
    const blueGallery = blue.slice(0, blue.indexOf("</section>"));
    expect(blueGallery).toContain("main.jpg");
    expect(blueGallery).not.toContain("red-1.jpg");
  });
});

describe("Souq phone buy bar", () => {
  it("is fixed at the bottom on phones only, with the price and both buttons", () => {
    const html = bar(render([option()]));
    const tag = html.slice(0, html.indexOf(">"));
    expect(tag).toContain("souq-buy-bar");
    expect(tag).toContain("fixed");
    expect(tag).toContain("bottom-0");
    expect(tag).toContain("md:hidden");
    expect(tag).toContain("safe-area-inset-bottom");
    expect(html).toContain("data-souq-price");
    expect(buyLinks(html)).toHaveLength(2);
  });

  it("the in-page buttons are for md and up, so phones see them once (in the bar)", () => {
    const html = render([option()]);
    const box = html.slice(0, html.indexOf("data-souq-buy-bar"));
    expect(box).toMatch(/<div class="hidden md:block"><div class="flex gap-2 flex-col"><a /);
  });
});
