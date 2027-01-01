import { beforeEach, describe, expect, it, vi } from "vitest";

/** What the link reader gives for whole pages, recorded before its shared parts moved to @workspace/store-reader (F-206f). */

const page = vi.hoisted(() => ({ html: "", finalUrl: "https://shop.example.com/p/1", status: 200 }));
vi.mock("@workspace/lib/agents/server", async (original) => ({ ...(await original<object>()), fetchPublicHtml: async () => ({ ...page }) }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: "u" } } }) } }) }));

import { POST } from "./route";

const ld = (value: unknown) => `<script type="application/ld+json">${typeof value === "string" ? value : JSON.stringify(value)}</script>`;
const read = async (html: string, more: Partial<typeof page> = {}) => {
  Object.assign(page, { html, finalUrl: "https://shop.example.com/p/1", status: 200 }, more);
  const response = await POST({ json: async () => ({ url: "https://shop.example.com/p/1", locale: "ar" }) } as never);
  return { status: response.status, body: await response.json() };
};

const PAGES: Record<string, string> = {
  "JSON-LD in a graph": `<html><head><title>ص</title>${ld({ "@graph": [{ "@type": "WebSite", name: "x" }, { "@type": ["Product", "Thing"], name: " شمعة\u00a0 لافندر ", description: "وصف  طويل", image: ["/a.jpg", "https://cdn.example.com/b.jpg", 5], additionalProperty: [{ name: "Weight", value: "500 g" }, { name: "Color", value: { name: "Red" } }], offers: [{ price: "1,250.50", priceCurrency: " EGP " }, { price: 9 }] }] })}<meta property="og:image" content="/og.jpg"></head><body></body></html>`,
  "broken JSON-LD, then a good one": `${ld("{not json")}${ld([null, { "@type": "schema:Product", name: "Kettle", image: "k.png", offers: { priceSpecification: { price: "٣٠٠" } } }])}`,
  "an offer outside a product": `<title> T </title>${ld({ "@type": "Event", offers: { price: 40, priceCurrency: " USD" } })}`,
  "meta tags only": `<head><title>Fallback</title><meta property="og:title" content=" Blender  2L "><meta name="description" content="Strong"><meta property="product:price:amount" content="EGP 2,199.00"><meta property="product:price:currency" content="EGP"><meta property="og:image" content="//cdn.example.com/m.jpg"></head>`,
  "lists and sizes": `<h1>x</h1><div><h3>المواصفات</h3><ul><li>الوزن: 1.5 kg</li><li>الأبعاد: 30 x 20 x 5 cm</li><li>no</li></ul></div><div class="product-description">Nice <b>thing</b></div><script>var a=1</script>`,
  nothing: `<div id="root"></div>`,
};
const AMAZON = `<title>Amazon</title><span id="productTitle"> Air Fryer 5L </span><div id="corePriceDisplay_desktop_feature_div"><span class="a-offscreen">EGP 3,499.00</span></div><img id="landingImage" data-a-dynamic-image='{"https://m.media/s.jpg":[10,10],"https://m.media/l.jpg":[500,500]}'><div id="feature-bullets"><ul><li>Fast heat</li><li>Easy clean</li></ul></div><table id="productDetails_techSpec_section_1"><tr><th>Item Weight</th><td>4 pounds</td></tr></table>`;

describe("fetch-product", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(Object.entries(PAGES))("reads %s as it always did", async (_, html) => expect(await read(html)).toMatchSnapshot());

  it("reads a marketplace page as it always did", async () => expect(await read(AMAZON, { finalUrl: "https://www.amazon.eg/dp/1" })).toMatchSnapshot());

  it("says when the page can't be opened", async () => expect(await read("", { status: 404 })).toEqual({ status: 400, body: { error: "Failed to fetch page (status 404)" } }));
});
