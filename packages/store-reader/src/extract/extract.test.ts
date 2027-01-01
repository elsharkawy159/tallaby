import { describe, expect, it } from "vitest";
import { cleanLink, linkKind, policyRank } from "./links.lib";
import { openPage } from "./page.lib";
import { readPolicyPage } from "./policy-page.lib";
import { parseCurrency, parsePrice } from "./price.lib";
import { isEmptyShell, parseAvailability, readProductPage } from "./product-page.lib";
import { parseRobots, robotsAllow } from "./robots.lib";
import { parseSitemap, sortMaps } from "./sitemap.lib";

const URL_ = "https://shop.com/products/candle";
const ld = (value: unknown) => `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
const read = (html: string, url = URL_) => readProductPage(openPage(html), url);

describe("prices", () => {
  it.each([
    [1250.5, null, 1250.5],
    ["1,250.50", null, 1250.5],
    ["1.250,50", null, 1250.5],
    ["EGP 2,199.00", "EGP", 2199],
    ["٢٬١٩٩٫٥٠ جنيه", "EGP", 2199.5],
    ["۳۰۰", null, 300],
    ["12,50", null, 12.5],
    ["1.250.000", null, 1250000],
    ["1 250,00 EGP", null, 1250],
    ["4.750", "KWD", 4.75],
    ["0.500", null, 0.5],
    // Two readings, two prices, or no price: none is better than a wrong one.
    ["1.250", "EGP", null],
    ["300 - 450", "EGP", null],
    ["1,2,3", null, null],
    ["0", null, null],
    [0, null, null],
    [-5, null, null],
    ["call us", null, null],
    [undefined, null, null],
  ])("reads %s (%s) as %s", (value, currency, price) => expect(parsePrice(value, currency)).toBe(price));

  it("knows a currency from its code or sign", () => expect(["egp", "ج.م", "L.E", "ر.س", "$", 5].map(parseCurrency)).toEqual(["EGP", "EGP", "EGP", "SAR", null, null]));
  it("knows stock words", () => expect(["https://schema.org/InStock", "out of stock", "SoldOut", "PreOrder", "maybe", null].map(parseAvailability)).toEqual([true, false, false, true, null, null]));
});

describe("product pages", () => {
  it("reads JSON-LD with a sale price, as newer WooCommerce writes it", () => {
    const offer = { "@type": "Offer", availability: "http://schema.org/OutOfStock", priceSpecification: [{ price: "300.00", priceCurrency: "EGP" }, { price: "400.00", priceCurrency: "EGP", priceType: "https://schema.org/ListPrice" }] };
    expect(read(ld({ "@graph": [{ "@type": "Product", name: "شمعة &amp; عود", image: ["/a.jpg"], description: "<p>رائحة</p>", offers: [offer] }] }))).toEqual({ url: URL_, title: "شمعة & عود", price: 300, priceFrom: false, listPrice: 400, currency: "EGP", available: false, options: [], image: "https://shop.com/a.jpg", summary: "رائحة" });
  });

  it("takes the cheapest choice that is in stock, and the choices", () => {
    const variant = (size: string, price: number, stock: string) => ({ "@type": "Product", size, offers: { price, priceCurrency: "EGP", availability: stock } });
    expect(read(ld({ "@type": "ProductGroup", name: "Shirt", hasVariant: [variant("S", 100, "OutOfStock"), variant("M", 150, "InStock"), variant("L", 200, "InStock")] }))).toMatchObject({ price: 150, priceFrom: true, available: true, options: [{ name: "Size", values: ["S", "M", "L"] }] });
    expect(read(ld({ "@type": "Product", name: "Cup", offers: { "@type": "AggregateOffer", lowPrice: "50", highPrice: "90", priceCurrency: "EGP" } }))).toMatchObject({ price: 50, priceFrom: true, available: null });
    // Sold by size, as a real store does: its page shows 380 first.
    expect(read(ld({ "@type": "Product", name: "أرانب", offers: [380, 304, 456].map((price) => ({ price, priceCurrency: "EGP" })) }))).toMatchObject({ price: 304, priceFrom: true });
  });

  it("takes this page's product, not one shown beside it", () => {
    const other = { "@type": "Product", name: "Lamp", url: "/products/lamp", offers: { price: 5 } };
    const own = { "@type": "Product", name: "Candle", url: "/products/candle/", offers: { price: 90 } };
    expect(read(ld([other, own]))).toMatchObject({ title: "Candle", price: 90 });
    expect(read(`<h1>Big Candle</h1>${ld([other, { ...own, url: undefined }])}`)).toMatchObject({ title: "Candle", price: 90 });
    expect(read(`<h1>All products</h1>${ld([other, { ...own, url: undefined }])}`, "https://shop.com/shop")).toBeNull();
  });

  it("reads meta tags only, microdata, and Arabic digits", () => {
    expect(read(`<meta property="og:title" content="Blender"><meta property="product:price:amount" content="٢٬١٩٩"><meta property="product:price:currency" content="EGP"><meta property="product:availability" content="in stock">`)).toMatchObject({ title: "Blender", price: 2199, currency: "EGP", available: true });
    expect(read(`<div itemscope itemtype="https://schema.org/Product"><b itemprop="name">Mug</b><span itemprop="price" content="75.00"></span><meta itemprop="priceCurrency" content="EGP"><link itemprop="availability" href="http://schema.org/InStock"></div>`)).toMatchObject({ title: "Mug", price: 75, currency: "EGP", available: true });
  });

  it("repairs JSON with raw line breaks, and ignores what it can't", () => {
    expect(read(`<script type="application/ld+json">{"@type":"Product","name":"Pen","description":"a\nb","offers":{"price":9,},}</script>`)).toMatchObject({ title: "Pen", price: 9, summary: "a b" });
    expect(read(`<script type="application/ld+json">{nope</script><h1>About us</h1>`)).toBeNull();
    expect(read(ld({ "@type": "Product", name: "T\uFFFD\uFFFD", offers: { price: 9 } }))).toBeNull();
  });

  it("knows a page that needs JavaScript", () => {
    expect(isEmptyShell(openPage(`<div id="root"></div><script src="/app.js"></script>`))).toBe(true);
    expect(isEmptyShell(openPage(`<p>${"word ".repeat(60)}</p>`))).toBe(false);
  });
});

describe("links", () => {
  it("keeps one address per page of this website only", () => {
    expect(cleanLink("/p/1?utm_source=x&size=2#top", "https://www.shop.com/")).toBe("https://www.shop.com/p/1?size=2");
    expect(cleanLink("http://shop.com/p/1", "https://www.shop.com/")).toBe("https://www.shop.com/p/1");
    for (const bad of ["https://evil.com/p", "https://shop.com.evil.com/", "javascript:alert(1)", "mailto:a@b.c", "https://shop.com:8443/", "https://u:p@shop.com/", "http://"]) expect(cleanLink(bad, "https://shop.com/")).toBeNull();
  });

  it("sorts products from lists and pages nobody needs", () => {
    const kinds = { "/products/a": "product", "/product/%D8%B4%D9%85%D8%B9%D8%A9/": "product", "/collections/all/products/a": "product", "/product-category/home/": "list", "/collections/new": "list", "/shop/": "list", "/cart": "skip", "/blog/best-products/x": "skip", "/a.jpg": "skip", "/shop?orderby=price": "skip", "/about-us": "other" };
    for (const [path, kind] of Object.entries(kinds)) expect([path, linkKind(`https://shop.com${path}`)]).toEqual([path, kind]);
  });

  it("finds the rules pages, by address or by the link's words", () => {
    expect(policyRank("https://shop.com/shipping-policy")).toBe(0);
    expect(policyRank("https://shop.com/pages/12", "سياسة الاستبدال")).toBe(1);
    expect(policyRank("https://shop.com/products/shipping-box")).toBeNull();
    expect(policyRank("https://shop.com/ceramic-cup")).toBeNull();
  });
});

describe("robots.txt", () => {
  const robots = (text: string) => parseRobots(text, "StoreReader");
  const allowed = (text: string, path: string) => robotsAllow(robots(text).rules, `https://shop.com${path}`);

  it("follows the longest rule, wildcards and ends", () => {
    const text = "User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\nDisallow: /*?s=\nDisallow: /*.pdf$\nDisallow:\nSitemap: https://shop.com/map.xml # here";
    expect(["/", "/wp-admin/x", "/wp-admin/admin-ajax.php", "/shop?s=a", "/a.pdf", "/a.pdf?x"].map((path) => allowed(text, path))).toEqual([true, false, true, false, false, true]);
    expect(robots(text).maps).toEqual(["https://shop.com/map.xml"]);
  });

  it("prefers our own group, and keeps the pause within reason", () => {
    const text = "User-agent: *\nDisallow: /\n\nUser-agent: other\nUser-agent: storereader\nCrawl-delay: 60\nDisallow: /private";
    expect([allowed(text, "/p"), allowed(text, "/private/x")]).toEqual([true, false]);
    expect(robots(text).delayMs).toBe(10_000);
  });

  it("stays fast on a hostile pattern", () => {
    const started = performance.now();
    allowed(`User-agent: *\nDisallow: /${"*a".repeat(2000)}$`, `/${"a".repeat(1900)}b`);
    expect(performance.now() - started).toBeLessThan(200);
  });
});

describe("site maps and rules pages", () => {
  it("reads an index, a cut map, and never a photo's address", () => {
    expect(parseSitemap(`<?xml version="1.0"?><sitemapindex><sitemap><loc>https://shop.com/a.xml?x=1&amp;y=2</loc></sitemap></sitemapindex>`, 10)).toEqual({ maps: ["https://shop.com/a.xml?x=1&y=2"], pages: [] });
    expect(parseSitemap(`<urlset><url><loc><![CDATA[https://shop.com/p/1]]></loc><image:loc>https://cdn.com/1.jpg</image:loc></url><url><loc>https://shop.com/p/2</loc></url><url><loc>https://shop.c`, 10).pages).toEqual(["https://shop.com/p/1", "https://shop.com/p/2"]);
    expect(sortMaps(["/post-sitemap.xml", "/page-sitemap.xml", "/product_cat-sitemap.xml", "/product-sitemap.xml", "/x.xml.gz"])).toEqual(["/product-sitemap.xml", "/page-sitemap.xml", "/post-sitemap.xml"]);
  });

  it("stays fast on a very large map", () => {
    const xml = `<urlset>${Array.from({ length: 80_000 }, (_, i) => `<url><loc>https://shop.com/p/${i}</loc></url>`).join("")}`;
    const started = performance.now();
    expect(parseSitemap(xml, 50_000).pages).toHaveLength(50_000);
    parseSitemap("<loc>".repeat(1_000_000), 50_000);
    expect(performance.now() - started).toBeLessThan(3000);
  });

  it("keeps a rules page's own words", () => {
    const page = openPage(`<nav>Menu</nav><main><h1>الشحن</h1><p>التوصيل خلال 3 أيام لكل المحافظات</p><ul><li>القاهرة: 50 جنيه</li></ul></main><footer>Copyright</footer>`);
    expect(readPolicyPage(page, "https://shop.com/s")).toEqual({ url: "https://shop.com/s", title: "الشحن", text: "الشحن\nالتوصيل خلال 3 أيام لكل المحافظات\nالقاهرة: 50 جنيه" });
    expect(readPolicyPage(openPage("<p>Hi</p>"), "https://shop.com/s")).toBeNull();
  });
});
