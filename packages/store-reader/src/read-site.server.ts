import { cleanLink, hostOf, linkKind, policyRank } from "./extract/links.lib";
import { openPage, type Page } from "./extract/page.lib";
import { readPolicyPage } from "./extract/policy-page.lib";
import { isEmptyShell, readProductPage } from "./extract/product-page.lib";
import { parseRobots, robotsAllow } from "./extract/robots.lib";
import { parseSitemap, sortMaps } from "./extract/sitemap.lib";
import { listAddress, PAGE_SIZE, readProductList } from "./sources/product-lists.lib";
import type { ApiKind, FoundPage, FoundProduct, GetResult, ReadDeps, ReadLimits, ReadPosition, SliceResult, StopReason } from "./reader.types";

/**
 * Reads a store from its address, one slice at a time: its public product list
 * when it has one, else its site map and product pages. Two pages at a time, and
 * nothing robots.txt closes. The caller saves the position after each slice.
 */

const MB = 1024 * 1024;
const PAGE_BYTES = MB;
const LIST_BYTES = 8 * MB;
const AT_ONCE = 2;
const MAX_MAPS = 30;
const MAX_TEXTS = 15;
/** Refusals or silences in a row that mean "stop". */
const MAX_REFUSALS = 6;
/** Product pages opened without one product before giving up. */
const MAX_FRUITLESS = 40;
const LIST_GAP_MS = 250;

export const startPosition = (website: string): ReadPosition => ({
  step: "start",
  origin: new URL(website).origin,
  robots: { rules: [], delayMs: 0 },
  apis: [],
  apiPage: 1,
  apiCurrency: null,
  maps: [],
  mapsAt: 0,
  texts: [],
  textsAt: 0,
  queue: [],
  queueAt: 0,
  found: 0,
  emptyPages: 0,
  refusals: 0,
});

const refused = (status: number) => [401, 403, 429, 503].includes(status);
const ok = (result: GetResult | null): result is GetResult => result !== null && result.status >= 200 && result.status < 300;

class Stop extends Error {
  constructor(readonly reason: StopReason) {
    super(reason);
  }
}

export async function readSlice(from: ReadPosition, limits: ReadLimits, deps: ReadDeps): Promise<SliceResult> {
  const { now = Date.now, wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)) } = deps;
  const at: ReadPosition = structuredClone(from);
  const products: FoundProduct[] = [];
  const pages: FoundPage[] = [];
  const endsAt = now() + limits.sliceMs;
  const timeLeft = () => now() < endsAt;
  const queued = new Set(at.queue);
  /** More addresses than products: some lead to nothing. */
  const queueMax = limits.products * 2 + 200;

  const get = async (url: string, options: Parameters<ReadDeps["get"]>[1]): Promise<GetResult | null> => {
    if (!robotsAllow(at.robots.rules, url)) return null;
    let result: GetResult;
    try {
      result = await deps.get(url, options);
    } catch (error) {
      // A page that is only too big says nothing about the site.
      if ((error as { code?: unknown }).code !== "too_large" && ++at.refusals >= MAX_REFUSALS) throw new Stop("unreachable");
      return null;
    }
    at.refusals = refused(result.status) ? at.refusals + 1 : 0;
    if (at.refusals >= MAX_REFUSALS) throw new Stop("blocked");
    // A redirect may leave the website, or lead to a page robots.txt closes.
    return hostOf(result.finalUrl) === hostOf(at.origin) && robotsAllow(at.robots.rules, result.finalUrl) ? result : null;
  };

  const keep = (found: FoundProduct[]) => {
    const room = found.slice(0, limits.products - at.found);
    products.push(...room);
    at.found += room.length;
  };

  const enqueue = (url: string) => {
    if (queued.has(url) || at.queue.length >= queueMax || !robotsAllow(at.robots.rules, url)) return;
    queued.add(url);
    at.queue.push(url);
  };

  /** The page's links: rules pages to read, and products and lists to open. */
  const takeLinks = ($: Page, base: string, rules: boolean) => {
    const links = new Map<string, string>();
    $("a[href]").each((_, el) => {
      const url = cleanLink($(el).attr("href")!, base);
      if (url && !links.has(url)) links.set(url, $(el).text().trim());
    });
    if (rules) addTexts([...links]);
    return [...links.keys()];
  };

  const addTexts = (links: [string, string][]) => {
    const ranked = links.flatMap(([url, label]) => {
      const rank = policyRank(url, label);
      return rank === null || at.texts.includes(url) || !robotsAllow(at.robots.rules, url) ? [] : [{ url, rank }];
    });
    at.texts.push(...ranked.sort((a, b) => a.rank - b.rank).map(({ url }) => url).slice(0, MAX_TEXTS - at.texts.length));
  };

  /** robots.txt comes before any page. None means everything is open; one that fails means nothing is (RFC 9309). */
  const readRobots = async (): Promise<string[]> => {
    const file = await deps.get(`${at.origin}/robots.txt`, { maxBytes: MB / 2 }).catch(() => {
      throw new Stop("unreachable");
    });
    if (file.status === 429 || file.status >= 500) throw new Stop(refused(file.status) ? "blocked" : "unreachable");
    const robots = ok(file) && !/^\s*</.test(file.body) ? parseRobots(file.body, deps.agent) : { rules: [], delayMs: 0, maps: [] };
    at.robots = { rules: robots.rules, delayMs: robots.delayMs };
    if (!robotsAllow(at.robots.rules, `${at.origin}/`)) throw new Stop("blocked");
    return robots.maps;
  };

  const start = async () => {
    let robotsMaps = await readRobots();
    const home = await deps.get(`${at.origin}/`, { maxBytes: PAGE_BYTES }).catch(() => {
      throw new Stop("unreachable");
    });
    const named = hostOf(at.origin);
    const landed = hostOf(home.finalUrl);
    // "shop.com" may send people to "store.shop.com", never to someone else's website.
    if (landed !== named && !landed.endsWith(`.${named}`) && !named.endsWith(`.${landed}`)) throw new Stop("moved");
    const origin = new URL(home.finalUrl).origin;
    if (origin !== at.origin) {
      at.origin = origin;
      if (landed !== named) robotsMaps = await readRobots();
    }
    if (refused(home.status)) throw new Stop("blocked");
    if (!ok(home)) throw new Stop("unreachable");

    const $ = openPage(home.body);
    if (isEmptyShell($)) at.emptyPages++;
    const links = takeLinks($, home.finalUrl, true);
    // Without a site map these are the way in.
    for (const kind of ["product", "list"] as const) links.filter((url) => linkKind(url) === kind).forEach(enqueue);
    const isWordPress = /wp-content|woocommerce/i.test(home.body);
    at.apis = (isWordPress ? ["woocommerce", "products_json"] : ["products_json", "woocommerce"]) as ApiKind[];
    at.maps = [...robotsMaps, ...["/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"].map((path) => at.origin + path)].flatMap((map) => cleanLink(map, at.origin) ?? []).filter((map, index, all) => all.indexOf(map) === index);
    at.step = "api";
  };

  /**
   * products.json has no currency, and a shop may show visitors another one. The
   * product's own page tells: the same price there means that page's currency.
   */
  const currencyOf = async (product: FoundProduct | undefined): Promise<string | null> => {
    const result = product?.price ? await get(product.url, { maxBytes: PAGE_BYTES }) : null;
    const shown = ok(result) ? readProductPage(openPage(result.body), product!.url) : null;
    return shown && shown.price === product!.price ? shown.currency : null;
  };

  const readList = async () => {
    const [kind] = at.apis;
    if (!kind) {
      at.step = "maps";
      return;
    }
    const result = await get(listAddress(kind, at.origin, at.apiPage), { maxBytes: LIST_BYTES, json: true });
    const answer = ok(result) ? readProductList(kind, result.body, at.origin, at.apiCurrency) : null;
    if (at.apiPage === 1) {
      if (!answer?.products.length) {
        at.apis.shift();
        return;
      }
      at.apis = [kind];
      if (kind === "products_json") {
        at.apiCurrency = await currencyOf(answer.products.find(({ available }) => available !== false) ?? answer.products[0]);
        for (const product of answer.products) product.currency = at.apiCurrency;
      }
    }
    keep(answer?.products ?? []);
    if (!answer || answer.sent < PAGE_SIZE || at.found >= limits.products) at.step = "texts";
    at.apiPage++;
    await wait(Math.max(LIST_GAP_MS, at.robots.delayMs));
  };

  const readMap = async () => {
    const map = at.maps[at.mapsAt++];
    if (!map || at.mapsAt > MAX_MAPS || at.queue.length >= queueMax) {
      at.step = "texts";
      return;
    }
    const result = await get(map, { maxBytes: LIST_BYTES });
    if (!ok(result)) return;
    const found = parseSitemap(result.body, 50_000);
    const maps = sortMaps(found.maps.flatMap((url) => cleanLink(url, at.origin) ?? [])).filter((url) => !at.maps.includes(url));
    at.maps.splice(at.mapsAt, 0, ...maps.slice(0, MAX_MAPS));
    const links = found.pages.flatMap((url) => cleanLink(url, at.origin) ?? []);
    addTexts(links.map((url) => [url, ""]));
    const kinds = links.map((url) => ({ url, kind: linkKind(url) }));
    const named = kinds.filter(({ kind }) => kind === "product");
    // A map of products may use any address; elsewhere only addresses that look like one.
    const chosen = named.length ? named : kinds.filter(({ url, kind }) => kind === "other" && policyRank(url) === null);
    chosen.forEach(({ url }) => enqueue(url));
  };

  const openText = async (url: string) => {
    const result = await get(url, { maxBytes: PAGE_BYTES });
    const page = ok(result) ? readPolicyPage(openPage(result.body), url) : null;
    if (page) pages.push(page);
  };

  const openProduct = async (url: string) => {
    const result = await get(url, { maxBytes: PAGE_BYTES });
    if (!ok(result)) return;
    const $ = openPage(result.body);
    const product = readProductPage($, url);
    if (product) keep([product]);
    else if (isEmptyShell($)) at.emptyPages++;
    // Lists lead to products, and products to others. `queue` holds each address once and is capped, so links can't go on for ever.
    for (const link of takeLinks($, result.finalUrl, false)) if (linkKind(link) === "product" || (!product && linkKind(link) === "list")) enqueue(link);
  };

  /** Opens up to two pages together; one alone when the site asks for a pause. */
  const openNext = async (list: string[], index: number, room: number, open: (url: string) => Promise<void>): Promise<number> => {
    const batch = list.slice(index, index + Math.min(at.robots.delayMs ? 1 : AT_ONCE, room));
    const results = await Promise.allSettled(batch.map(open));
    const failed = results.find((result) => result.status === "rejected");
    if (failed) throw failed.reason;
    if (at.robots.delayMs) await wait(at.robots.delayMs);
    return index + batch.length;
  };

  const finished = (): SliceResult => {
    if (at.found > 0) return { position: null, products, pages };
    return { position: null, products, pages, stopped: at.emptyPages > 0 ? "needs_browser" : "no_products" };
  };

  try {
    while (timeLeft()) {
      if (at.step === "start") await start();
      else if (at.step === "api") await readList();
      else if (at.step === "maps") await readMap();
      else if (at.step === "texts") {
        if (at.textsAt < at.texts.length) at.textsAt = await openNext(at.texts, at.textsAt, AT_ONCE, openText);
        else if (at.apis.length) return finished();
        else at.step = "crawl";
      } else {
        const fruitless = at.found === 0 && at.queueAt >= MAX_FRUITLESS;
        if (fruitless || at.found >= limits.products || at.queueAt >= at.queue.length) return finished();
        at.queueAt = await openNext(at.queue, at.queueAt, limits.products - at.found, openProduct);
      }
    }
    return { position: at, products, pages };
  } catch (error) {
    if (error instanceof Stop) return { position: null, products, pages, stopped: error.reason };
    throw error;
  }
}
