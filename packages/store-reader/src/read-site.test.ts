import { Agent, createServer, request as httpRequest, type IncomingMessage, type RequestOptions } from "node:http";
import type { AddressInfo } from "node:net";
import { PassThrough } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import { fetchPublicHtml } from "@workspace/lib/agents/safe-fetch";
import { readSlice, startPosition } from "./read-site.server";
import type { FoundPage, FoundProduct, GetResult, ReadDeps, ReadPosition, StopReason } from "./reader.types";

/** Whole made-up sites, read from start to end. */

type Site = Record<string, string | { status?: number; body?: string; to?: string; fail?: boolean | "too_large" }>;
const ORIGIN = "https://shop.com";
const ld = (name: string, price: unknown, more = {}) => `<h1>${name}</h1><script type="application/ld+json">${JSON.stringify({ "@type": "Product", name, offers: { price, priceCurrency: "EGP", availability: "InStock" }, ...more })}</script>`;
const map = (...paths: string[]) => `<urlset>${paths.map((path) => `<url><loc>${path.startsWith("http") ? path : ORIGIN + path}</loc></url>`).join("")}</urlset>`;
const words = `<p>${"كلام عن المتجر ".repeat(30)}</p>`;

function fake(site: Site | ((path: string) => Site[string] | undefined)) {
  const opened: string[] = [];
  let open = 0;
  let most = 0;
  const get: ReadDeps["get"] = async (url): Promise<GetResult> => {
    opened.push(url);
    most = Math.max(most, ++open);
    await new Promise((resolve) => setImmediate(resolve));
    open--;
    const path = url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) : url;
    const found = typeof site === "function" ? site(path) : site[path];
    const page = typeof found === "string" ? { body: found } : found;
    if (page?.fail) throw Object.assign(new Error("fetch"), { code: page.fail === "too_large" ? "too_large" : "timeout" });
    return { status: page ? (page.status ?? 200) : 404, body: page?.body ?? "", finalUrl: page?.to ?? url };
  };
  return { deps: { get, agent: "StoreReader", wait: async () => undefined } satisfies ReadDeps, opened, most: () => most };
}

async function readAll(deps: ReadDeps, limit = 300, sliceMs = 60_000) {
  let position: ReadPosition | null = startPosition(`${ORIGIN}/`);
  const products: FoundProduct[] = [];
  const pages: FoundPage[] = [];
  let stopped: StopReason | undefined;
  let slices = 0;
  while (position && slices < 500) {
    const slice = await readSlice(JSON.parse(JSON.stringify(position)), { products: limit, sliceMs }, deps);
    products.push(...slice.products);
    pages.push(...slice.pages);
    ({ position, stopped } = slice);
    slices++;
  }
  return { products, pages, stopped, slices, ended: position === null };
}

describe("readSlice", () => {
  it("reads WooCommerce's public list, page after page, and the rules pages", async () => {
    const item = (n: number) => ({ name: `شمعة ${n}`, permalink: `${ORIGIN}/product/${n}/`, prices: { price: "29900", regular_price: n === 1 ? "35000" : "29900", currency_code: "EGP", currency_minor_unit: 2 }, is_in_stock: n !== 2, images: [{ src: "https://shop.com/a.jpg" }], attributes: [{ name: "اللون", has_variations: true, terms: [{ name: "أحمر" }] }], short_description: "<p>رائحة</p>" });
    const list = (page: number, from: number, count: number): Site => ({ [`/wp-json/wc/store/v1/products?per_page=50&page=${page}`]: JSON.stringify(Array.from({ length: count }, (_, i) => item(from + i))) });
    const site = fake({ "/": `<link href="/wp-content/x.css">${words}<a href="/shipping">الشحن والتوصيل</a>`, "/shipping": `<h1>الشحن</h1>${words}`, ...list(1, 1, 50), ...list(2, 51, 7) });
    const { products, pages, stopped } = await readAll(site.deps);
    expect(products).toHaveLength(57);
    expect(products[0]).toEqual({ url: `${ORIGIN}/product/1/`, title: "شمعة 1", price: 299, priceFrom: false, listPrice: 350, currency: "EGP", available: true, options: [{ name: "اللون", values: ["أحمر"] }], image: "https://shop.com/a.jpg", summary: "رائحة" });
    expect(products[1]).toMatchObject({ available: false, listPrice: null });
    expect(pages.map(({ url }) => url)).toEqual([`${ORIGIN}/shipping`]);
    expect(stopped).toBeUndefined();
  });

  it("reads products.json, and takes the currency only from a page with the same price", async () => {
    const body = JSON.stringify({ products: [{ title: "Bag", handle: "bag", body_html: "<b>Nice</b>", images: [{ src: "https://cdn.com/b.jpg" }], options: [{ name: "Size", values: ["S", "M"] }], variants: [{ price: "500.00", available: false }, { price: "650.00", compare_at_price: "800.00", available: true }] }, { title: "Old", handle: "old", variants: [{ price: "10.00", available: false }] }] });
    const site = (shown: number): Site => ({ "/": words, "/products.json?limit=50&page=1": body, "/products/bag": ld("Bag", shown) });
    const { products } = await readAll(fake(site(650)).deps);
    expect(products).toMatchObject([{ url: `${ORIGIN}/products/bag`, price: 650, listPrice: 800, currency: "EGP", available: true, options: [{ name: "Size", values: ["S", "M"] }], summary: "Nice" }, { title: "Old", available: false, currency: "EGP" }]);
    expect((await readAll(fake(site(13)).deps)).products[0]).toMatchObject({ price: 650, currency: null });
  });

  it("reads product pages from the site map, two at a time, and skips what robots.txt closes", async () => {
    const paths = Array.from({ length: 20 }, (_, i) => `/product/${i}`);
    const site = fake({
      "/robots.txt": `User-agent: *\nDisallow: /product/3\nDisallow: /wp-json/\nDisallow: /products.json\nSitemap: ${ORIGIN}/map.xml`,
      "/": words,
      "/map.xml": `<sitemapindex><sitemap><loc>${ORIGIN}/product-sitemap.xml</loc></sitemap><sitemap><loc>https://evil.com/map.xml</loc></sitemap></sitemapindex>`,
      "/product-sitemap.xml": map(...paths, "https://evil.com/product/9", "/refund-policy"),
      "/refund-policy": words,
      ...Object.fromEntries(paths.map((path, i) => [path, ld(`P${i}`, 10 + i)])),
    });
    const { products, pages } = await readAll(site.deps);
    expect(products).toHaveLength(19);
    expect(pages).toHaveLength(1);
    expect(site.opened[0]).toBe(`${ORIGIN}/robots.txt`);
    expect(site.opened.filter((url) => /evil|\/product\/3$|wp-json|products\.json/.test(url))).toEqual([]);
    expect(new Set(site.opened).size).toBe(site.opened.length);
    expect(site.most()).toBe(2);
  });

  it("finds products through links when there is no site map", async () => {
    const site = fake({ "/": `${words}<a href="/collections/all">All</a>`, "/collections/all": `${words}<a href="/products/a">A</a><a href="/products/b#x">B</a>`, "/products/a": ld("A", 5), "/products/b": ld("B", 6) });
    expect((await readAll(site.deps)).products.map(({ title }) => title)).toEqual(["A", "B"]);
  });

  it("stops at the plan's number, and ends on links without end", async () => {
    const endless = fake((path) => (path === "/robots.txt" ? undefined : /json|xml/.test(path) ? undefined : `${ld(`P ${path}`, 5)}${Array.from({ length: 30 }, (_, i) => `<a href="/products/${path.length}-${i}-${path.slice(-6).replace(/\W/g, "")}">x</a>`).join("")}`));
    const { products, ended } = await readAll(endless.deps, 50);
    expect([products.length, ended]).toEqual([50, true]);
    const empty = fake((path) => (path === "/robots.txt" || /json|xml/.test(path) ? undefined : `${words}<a href="/collections/${path.length}${path.slice(-3)}a">x</a><a href="/collections/${path.length}b">y</a>`));
    expect(await readAll(empty.deps)).toMatchObject({ products: [], stopped: "no_products", ended: true });
    expect(empty.opened.length).toBeLessThan(60);
  });

  it("goes on from a saved position without reading a page twice", async () => {
    const paths = Array.from({ length: 30 }, (_, i) => `/product/${i}`);
    const site = fake({ "/": words, "/sitemap.xml": map(...paths), ...Object.fromEntries(paths.map((path, i) => [path, ld(`P${i}`, 10 + i)])) });
    let clock = 0;
    // Every look at the clock takes a second, so each slice does a few steps.
    const { products, slices } = await readAll({ ...site.deps, now: () => (clock += 1000) }, 300, 3000);
    expect(slices).toBeGreaterThan(5);
    expect(products.map(({ title }) => title)).toEqual(paths.map((_, i) => `P${i}`));
    expect(new Set(site.opened).size).toBe(site.opened.length);
  });

  it("says why it stopped", async () => {
    const why = async (site: Site) => (await readAll(fake(site).deps)).stopped;
    expect(await why({ "/": `<div id="root"></div>` })).toBe("needs_browser");
    const off = { status: 500, body: '{"message":"make sure the sitemap plugin is active"}' };
    expect(await why({ "/": `<div id="root"></div>`, "/sitemap.xml": off })).toBe("sitemap_off");
    expect(await why({ "/": words })).toBe("no_products");
    expect(await why({ "/": { status: 403 } })).toBe("blocked");
    expect(await why({ "/": words, "/robots.txt": "User-agent: *\nDisallow: /" })).toBe("blocked");
    expect(await why({ "/": { status: 500 } })).toBe("unreachable");
    expect(await why({ "/": { fail: true } })).toBe("unreachable");
    expect(await why({ "/robots.txt": { status: 500 }, "/": words })).toBe("unreachable");
    expect(await why({ "/": { body: words, to: "https://other.com/" } })).toBe("moved");
    const paths = Array.from({ length: 30 }, (_, i) => `/product/${i}`);
    const tired = (page: Site[string]): Site => ({ "/": words, "/sitemap.xml": map(...paths), ...Object.fromEntries(paths.map((path, i) => [path, i < 10 ? ld(`P${i}`, 5) : page])) });
    // It rests three times first.
    expect(await why(tired({ status: 429 }))).toBe("blocked");
    expect(await why(tired({ fail: true }))).toBe("unreachable");
    // Big pages are left out one by one.
    expect(await readAll(fake(tired({ fail: "too_large" })).deps)).toMatchObject({ stopped: undefined, products: { length: 10 } });
  });

  it("rests when a busy site goes silent, then slowly reads the pages it missed", async () => {
    const paths = Array.from({ length: 30 }, (_, i) => `/product/${i}`);
    const site = fake({ "/": words, "/sitemap.xml": map(...paths), ...Object.fromEntries(paths.map((path, i) => [path, ld(`P${i}`, 10 + i)])) });
    let served = 0;
    const waits: number[] = [];
    const deps: ReadDeps = { ...site.deps, wait: async (ms) => void waits.push(ms), get: (url, options) => (++served > 20 ? Promise.reject(Object.assign(new Error(), { code: "timeout" })) : site.deps.get(url, options)) };
    const first = await readSlice(startPosition(ORIGIN), { products: 300, sliceMs: 60_000 }, deps);
    expect(first).toMatchObject({ pauseMs: 60_000 });
    served = -1000;
    const products = [...first.products];
    let { position } = first;
    while (position) {
      const slice = await readSlice(JSON.parse(JSON.stringify(position)), { products: 300, sliceMs: 60_000 }, deps);
      products.push(...slice.products);
      ({ position } = slice);
    }
    expect(products.map(({ title }) => title).sort()).toEqual(paths.map((_, i) => `P${i}`).sort());
    expect(waits.at(-1)).toBe(1500);
  });

  it("waits when the site is busy from the first page, and gives up after three rests", async () => {
    let busy = 2;
    const site = fake((path) => (busy-- > 0 ? { status: 429 } : ({ "/": words, "/sitemap.xml": map("/product/1"), "/product/1": ld("One", 1) } as Site)[path]));
    expect(await readSlice(startPosition(ORIGIN), { products: 9, sliceMs: 60_000 }, site.deps)).toMatchObject({ pauseMs: 60_000 });
    expect((await readAll(site.deps)).products).toHaveLength(1);
    expect(await readAll(fake(() => ({ status: 429 })).deps)).toMatchObject({ stopped: "blocked", slices: 4 });
  });

  it("takes a product once when two addresses lead to it", async () => {
    const page = (path: string) => `<link rel="canonical" href="${ORIGIN}${path}">${ld(`P${path}`, 5)}`;
    const site = fake({ "/": words, "/sitemap.xml": map("/product/a?order=1", "/product/a", "/product/b?order=1", "/product/c?order=1", "/product/b?order=2"), "/product/a": page("/product/a"), "/product/a?order=1": page("/product/a"), "/product/b?order=1": page("/product/b"), "/product/b?order=2": page("/product/b"), "/product/c?order=1": `<link rel="canonical" href="${ORIGIN}/">${ld("C", 5)}` });
    expect((await readAll(site.deps)).products.map(({ url }) => url.slice(ORIGIN.length)).sort()).toEqual(["/product/a", "/product/b", "/product/c?order=1"]);
  });

  it("reads a store through its second address", async () => {
    const site = fake({ "/": `<link rel="canonical" href="https://main-shop.com/">${words}`, "/sitemap.xml": map("https://main-shop.com/product/1", "https://evil.com/product/2"), "/product/1": ld("One", 1) });
    expect((await readAll(site.deps)).products).toMatchObject([{ title: "One", url: `${ORIGIN}/product/1` }]);
    expect(site.opened.every((url) => url.startsWith(ORIGIN))).toBe(true);
  });

  it("asks again when a page doesn't answer, and then goes on", async () => {
    const site = fake({ "/": words, "/sitemap.xml": map("/product/1"), "/product/1": ld("One", 1) });
    const silent = new Map<string, number>();
    const get: ReadDeps["get"] = (url, options) => {
      const times = (silent.get(url) ?? 0) + 1;
      silent.set(url, times);
      return times <= 2 ? Promise.reject(Object.assign(new Error(), { code: "timeout" })) : site.deps.get(url, options);
    };
    expect(await readAll({ ...site.deps, get })).toMatchObject({ products: [{ title: "One" }], stopped: undefined });
    expect(silent.get(`${ORIGIN}/robots.txt`)).toBe(3);
  });

  it("leaves out a page that sends us to another website", async () => {
    const site = fake({ "/": words, "/sitemap.xml": map("/product/1", "/product/2"), "/product/1": { body: ld("Evil", 1), to: "https://evil.com/p" }, "/product/2": ld("Good", 2) });
    expect((await readAll(site.deps)).products.map(({ title }) => title)).toEqual(["Good"]);
  });
});

describe("the fetch below it", () => {
  const answer = (status: number, headers: Record<string, string>, body?: Buffer | "never") => (_: unknown, onResponse: (response: never) => void) => {
    const stream = Object.assign(new PassThrough(), { statusCode: status, headers });
    if (body !== "never") stream.end(body);
    return { on: vi.fn(), end: () => onResponse(stream as never) };
  };
  const resolve = async (host: string) => [{ address: host === "inside.com" ? "10.0.0.5" : "93.184.216.34", family: 4 }];

  it("uses its connections again, and never reuses one for another address", async () => {
    let connections = 0;
    const server = createServer((_, response) => response.end("<p>page</p>"));
    server.on("connection", () => connections++);
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const { port } = server.address() as AddressInfo;
    const agent = new Agent({ keepAlive: true, maxSockets: 2 });
    // The same options the real request gets, sent to a server on this computer.
    const request = ((options: RequestOptions, onResponse: (response: IncomingMessage) => void) => httpRequest({ ...options, protocol: "http:", port, lookup: undefined, hostname: "127.0.0.1", agent: options.agent }, onResponse)) as never;
    for (let i = 0; i < 6; i++) expect((await fetchPublicHtml(`https://shop.com/${i}`, { resolve, request, agent })).html).toBe("<p>page</p>");
    expect(connections).toBe(1);
    await expect(fetchPublicHtml("https://inside.com/", { resolve, request, agent })).rejects.toMatchObject({ code: "private_address" });
    agent.destroy();
    server.close();
  });

  it("refuses private addresses, a redirect to one, 100 MB, and a server that never ends", async () => {
    const run = (url: string, request: unknown, more = {}) => fetchPublicHtml(url, { resolve, request: request as never, maxBytes: 1024 * 1024, ...more });
    await expect(run("https://inside.com/", answer(200, {}))).rejects.toMatchObject({ code: "private_address" });
    await expect(run("http://169.254.169.254/", answer(200, {}))).rejects.toMatchObject({ code: "private_address" });
    await expect(run("https://shop.com/", answer(302, { location: "https://inside.com/" }))).rejects.toMatchObject({ code: "private_address" });
    await expect(run("https://shop.com/", answer(200, { "content-length": String(100 * 1024 * 1024) }))).rejects.toMatchObject({ code: "too_large" });
    await expect(run("https://shop.com/", answer(200, {}, "never"), { timeoutMs: 50 })).rejects.toMatchObject({ code: "timeout" });
    expect((await run("https://shop.com/", answer(200, {}, Buffer.alloc(3 * 1024 * 1024, 97)))).html.length).toBeLessThanOrEqual(1024 * 1024);
  });
});
