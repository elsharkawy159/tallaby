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
/** A page that didn't answer is asked again after these pauses. */
const RETRY_AFTER_MS = [1_000, 4_000];
/** Refusals or silences in a row that mean "stop". */
const MAX_REFUSALS = 6;
/** After that many, a site that had answered gets a rest, then slower visits, up to this many times. */
const MAX_PAUSES = 3;
const PAUSE_MS = 60_000;
const SLOW_MS = 1_500;
/** Product pages opened without one product before giving up. */
const MAX_FRUITLESS = 40;
const LIST_GAP_MS = 250;

export const startPosition = (website: string): ReadPosition => ({
  step: "start",
  origin: new URL(website).origin,
  alias: null,
  robots: { rules: [], delayMs: 0 },
  apis: [],
  apiPage: 1,
  apiCurrency: null,
  maps: [],
  mapsAt: 0,
  mapOff: false,
  texts: [],
  textsAt: 0,
  queue: [],
  queueAt: 0,
  taken: [],
  found: 0,
  emptyPages: 0,
  refusals: 0,
  missed: [],
  missedBecause: "unreachable",
  pauses: 0,
});

/** "Too many requests": the site is open, only not so fast. */
const TOO_MANY = 429;
/** Easy Orders answers 500 with "make sure the sitemap plugin is active". */
const MAP_OFF = /sitemap plugin/i;
const refused = (status: number) => [401, 403, 429, 503].includes(status);
const ok = (result: GetResult | null): result is GetResult => result !== null && result.status >= 200 && result.status < 300;

class Stop extends Error {
  constructor(readonly reason: StopReason) {
    super(reason);
  }
}

class Pause extends Error {}

export async function readSlice(from: ReadPosition, limits: ReadLimits, deps: ReadDeps): Promise<SliceResult> {
  const { now = Date.now, wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)) } = deps;
  const at: ReadPosition = structuredClone(from);
  const products: FoundProduct[] = [];
  const pages: FoundPage[] = [];
  const endsAt = now() + limits.sliceMs;
  const timeLeft = () => now() < endsAt;
  const queued = new Set([...at.queue, ...at.taken]);
  /** More addresses than products: some lead to nothing. */
  const queueMax = limits.products * 2 + 200;

  /** One page, asked again when nothing came back: a busy server often drops a connection and takes the next. */
  const open: ReadDeps["get"] = async (url, options) => {
    for (let tries = 0; ; tries++) {
      try {
        return await deps.get(url, options);
      } catch (error) {
        const again = RETRY_AFTER_MS[tries];
        const passing = ["timeout", "http_error"].includes(String((error as { code?: unknown }).code));
        if (!passing || again === undefined) throw error;
        await wait(again);
      }
    }
  };

  /** The site stopped answering. One that answered before is only busy. */
  const giveUp = (reason: StopReason, status = 0) => (at.pauses < MAX_PAUSES && (status === TOO_MANY || at.found > 0) ? new Pause() : new Stop(reason));

  /** With no product at all, a switched-off site map is the reason the seller can fix. */
  const nothingBecause = (reason: StopReason): StopReason => (at.mapOff && at.found === 0 ? "sitemap_off" : reason);

  const link = (href: string, base = at.origin) => cleanLink(href, base, at.alias);

  const get = async (url: string, options: Parameters<ReadDeps["get"]>[1], onMiss?: () => void): Promise<GetResult | null> => {
    if (!robotsAllow(at.robots.rules, url)) return null;
    let result: GetResult;
    try {
      result = await open(url, options);
    } catch (error) {
      // A page that is only too big says nothing about the site.
      if ((error as { code?: unknown }).code === "too_large") return null;
      at.missedBecause = "unreachable";
      onMiss?.();
      if (++at.refusals >= MAX_REFUSALS) throw giveUp("unreachable");
      return null;
    }
    at.refusals = refused(result.status) ? at.refusals + 1 : 0;
    if (at.refusals) {
      at.missedBecause = "blocked";
      onMiss?.();
    }
    if (at.refusals >= MAX_REFUSALS) throw giveUp("blocked", result.status);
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
      const url = link($(el).attr("href")!, base);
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
    const file = await open(`${at.origin}/robots.txt`, { maxBytes: MB / 2 }).catch(() => {
      throw new Stop("unreachable");
    });
    if (file.status === 429 || file.status >= 500) throw giveUp(refused(file.status) ? "blocked" : "unreachable", file.status);
    const robots = ok(file) && !/^\s*</.test(file.body) ? parseRobots(file.body, deps.agent) : { rules: [], delayMs: 0, maps: [] };
    at.robots = { rules: robots.rules, delayMs: robots.delayMs };
    if (!robotsAllow(at.robots.rules, `${at.origin}/`)) throw new Stop("blocked");
    return robots.maps;
  };

  const start = async () => {
    let robotsMaps = await readRobots();
    const home = await open(`${at.origin}/`, { maxBytes: PAGE_BYTES }).catch(() => {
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
    if (refused(home.status)) throw giveUp("blocked", home.status);
    if (!ok(home)) throw new Stop("unreachable");

    const $ = openPage(home.body);
    if (isEmptyShell($)) at.emptyPages++;
    const main = hostOf($('link[rel="canonical"]').attr("href") ?? $('meta[property="og:url"]').attr("content") ?? "");
    at.alias = main && main !== hostOf(at.origin) ? main : null;
    const links = takeLinks($, home.finalUrl, true);
    // Without a site map these are the way in.
    for (const kind of ["product", "list"] as const) links.filter((url) => linkKind(url) === kind).forEach(enqueue);
    const isWordPress = /wp-content|woocommerce/i.test(home.body);
    at.apis = (isWordPress ? ["woocommerce", "products_json"] : ["products_json", "woocommerce"]) as ApiKind[];
    at.maps = [...robotsMaps, ...["/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"].map((path) => at.origin + path)].flatMap((map) => link(map) ?? []).filter((map, index, all) => all.indexOf(map) === index);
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
    // A product whose page robots.txt closes is left out: its price can't be checked again there.
    keep((answer?.products ?? []).filter(({ url }) => robotsAllow(at.robots.rules, url)));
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
    if (result && result.status >= 400 && MAP_OFF.test(result.body.slice(0, 500))) at.mapOff = true;
    if (!ok(result)) return;
    const found = parseSitemap(result.body, 50_000);
    const maps = sortMaps(found.maps.flatMap((url) => link(url) ?? [])).filter((url) => !at.maps.includes(url));
    at.maps.splice(at.mapsAt, 0, ...maps.slice(0, MAX_MAPS));
    const links = found.pages.flatMap((url) => link(url) ?? []);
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
    const result = await get(url, { maxBytes: PAGE_BYTES }, () => at.missed.push(url));
    if (!ok(result)) return;
    const $ = openPage(result.body);
    const product = readProductPage($, url);
    if (product) {
      // "?order=1" and the like: one product under two addresses, and the page names the real one.
      const main = link($('link[rel="canonical"]').attr("href") ?? url) ?? url;
      const same = main !== url && new URL(main).pathname === new URL(url).pathname;
      if (!same) keep([product]);
      else if (!queued.has(main)) {
        queued.add(main);
        at.taken.push(main);
        keep([{ ...product, url: main }]);
      }
    }
    else if (isEmptyShell($)) at.emptyPages++;
    // Lists lead to products, and products to others. `queue` holds each address once and is capped, so links can't go on for ever.
    for (const next of takeLinks($, result.finalUrl, false)) if (linkKind(next) === "product" || (!product && linkKind(next) === "list")) enqueue(next);
  };

  /** Opens up to two pages together; one alone when the site asks for a pause. */
  const openNext = async (list: string[], index: number, room: number, open: (url: string) => Promise<void>): Promise<number> => {
    const batch = list.slice(index, index + Math.min(at.robots.delayMs ? 1 : AT_ONCE, room));
    const results = await Promise.allSettled(batch.map(open));
    const failed = results.find((result) => result.status === "rejected");
    if (failed) {
      // The pages of this batch were opened or noted as missed.
      if (failed.reason instanceof Pause && list === at.queue) at.queueAt = index + batch.length;
      throw failed.reason;
    }
    if (at.robots.delayMs) await wait(at.robots.delayMs);
    return index + batch.length;
  };

  const finished = (): SliceResult => {
    // One page in ten still missing after every rest isn't the whole store.
    if (at.found > 0) return { position: null, products, pages, ...(at.missed.length * 10 > at.found ? { stopped: at.missedBecause } : {}) };
    return { position: null, products, pages, stopped: nothingBecause(at.emptyPages > 0 ? "needs_browser" : "no_products") };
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
        if (!fruitless && at.missed.length && at.queueAt >= at.queue.length && at.pauses < MAX_PAUSES) {
          at.queue.push(...at.missed.splice(0));
          throw new Pause();
        }
        if (fruitless || at.found >= limits.products || at.queueAt >= at.queue.length) return finished();
        at.queueAt = await openNext(at.queue, at.queueAt, limits.products - at.found, openProduct);
      }
    }
    return { position: at, products, pages };
  } catch (error) {
    if (error instanceof Pause) {
      at.pauses++;
      at.refusals = 0;
      at.robots.delayMs = Math.max(SLOW_MS, at.robots.delayMs);
      return { position: at, products, pages, pauseMs: PAUSE_MS };
    }
    if (error instanceof Stop) return { position: null, products, pages, stopped: nothingBecause(error.reason) };
    throw error;
  }
}
