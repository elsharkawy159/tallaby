/** What the reader gives and keeps. Everything in a position is plain JSON, so a reading can stop and go on anywhere. */

export type FoundProduct = {
  url: string;
  title: string;
  /** Null when the store shows none we are sure of. Never a guess. */
  price: number | null;
  /** Choices cost different amounts: `price` is the lowest, so show it as "from". */
  priceFrom: boolean;
  /** The price before the discount, only when it is higher. */
  listPrice: number | null;
  currency: string | null;
  /** Null when the store doesn't say. */
  available: boolean | null;
  options: { name: string; values: string[] }[];
  image: string | null;
  summary: string;
};

/** A page with the store's own rules: delivery, returns, contact. */
export type FoundPage = { url: string; title: string; text: string };

export type StopReason =
  /** No answer, or an error page. */
  | "unreachable"
  /** The site refuses readers: robots.txt, or it answers 401, 403, 429 or 503. */
  | "blocked"
  /** The address leads to another website. */
  | "moved"
  /** Pages are drawn by JavaScript, so there is nothing to read in them. */
  | "needs_browser"
  /** The platform has a site map, and the seller must switch it on. */
  | "sitemap_off"
  | "no_products";

export type ReadPosition = {
  step: "start" | "api" | "maps" | "texts" | "crawl";
  /** "https://shop.com", once the first page answered. */
  origin: string;
  /** The store's main domain, when this address is its second one. Its links mean the same pages here. */
  alias: string | null;
  robots: { rules: { allow: boolean; path: string }[]; delayMs: number };
  /** Product lists still to try, then the one that answered. */
  apis: ApiKind[];
  apiPage: number;
  apiCurrency: string | null;
  maps: string[];
  mapsAt: number;
  /** The site map answered that it is switched off, as on Easy Orders. */
  mapOff: boolean;
  texts: string[];
  textsAt: number;
  /** Product pages to open. Also every address seen, so none is opened twice. */
  queue: string[];
  queueAt: number;
  /** Real addresses of products taken from a second address. */
  taken: string[];
  found: number;
  /** Pages opened that were empty without JavaScript. */
  emptyPages: number;
  /** Refusals and silences in a row. */
  refusals: number;
  /** Pages that didn't answer, opened again at the end, and how many times we stepped back. */
  missed: string[];
  missedBecause: "unreachable" | "blocked";
  pauses: number;
};

export type ApiKind = "woocommerce" | "products_json";

export type ReadLimits = { products: number; sliceMs: number };

export type GetResult = { status: number; body: string; finalUrl: string };
export type ReadDeps = {
  /** Throws when nothing came back. */
  get: (url: string, options: { maxBytes: number; json?: boolean }) => Promise<GetResult>;
  /** Our name in robots.txt, without a version. */
  agent: string;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
};

export type SliceResult = { position: ReadPosition | null; products: FoundProduct[]; pages: FoundPage[]; stopped?: StopReason; /** The site needs a rest: go on after this long. */ pauseMs?: number };
