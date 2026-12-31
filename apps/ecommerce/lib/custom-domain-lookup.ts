/**
 * Store-host lookups for proxy.ts, which runs on every request and can't
 * use `unstable_cache`. Results are kept in memory per server instance for a
 * short while, so a domain going live (or being removed), or a store's
 * default language changing, shows up within a minute without a database
 * query per request.
 */

import {
  findRenamedStoreHost,
  findStoreHostByCustomDomain,
  findStoreHostBySubdomain,
  type StoreHostInfo,
} from "@workspace/lib/storefront/server";
import { storeShowsProduct } from "./store-product-exists.server";

const HIT_TTL_MS = 60_000;
const MISS_TTL_MS = 30_000;
const MAX_ENTRIES = 5_000;

type Entry<T> = { value: T | null; expires: number };

function memo<T>(lookup: (key: string) => Promise<T | null>) {
  const cache = new Map<string, Entry<T>>();
  const pending = new Map<string, Promise<T | null>>();

  /**
   * Frees a place when full: the oldest miss, so a flood of made-up hosts only
   * pushes out itself. With no miss left, the oldest store goes once it has
   * expired, or for another store. An expired store is kept while it can be:
   * it still answers when the database fails.
   */
  const makeRoom = (forStore: boolean): boolean => {
    if (cache.size < MAX_ENTRIES) return true;
    for (const [key, entry] of cache) if (!entry.value) return cache.delete(key);
    for (const [key, entry] of cache) return (forStore || entry.expires <= Date.now()) && cache.delete(key);
    return true;
  };

  const load = async (key: string, now: number, known: T | null): Promise<T | null> => {
    let value: T | null;
    try {
      value = await lookup(key);
    } catch (error) {
      console.error("Store host lookup failed:", error);
      // Keep serving what we knew rather than taking the store down.
      return known;
    }
    // Deleted first, so the Map's order stays oldest to newest.
    cache.delete(key);
    if (makeRoom(value !== null)) cache.set(key, { value, expires: now + (value ? HIT_TTL_MS : MISS_TTL_MS) });
    return value;
  };

  return async (key: string): Promise<T | null> => {
    const now = Date.now();
    const hit = cache.get(key);
    if (hit && hit.expires > now) return hit.value;

    // Requests for the same host at the same time share one query.
    let request = pending.get(key);
    if (!request) {
      request = load(key, now, hit?.value ?? null).finally(() => pending.delete(key));
      pending.set(key, request);
    }
    return request;
  };
}

export type { StoreHostInfo };

/**
 * "faster" → its store: the active custom domain (`faster-eg.com`) the
 * subdomain forwards to, and the store's languages. Null for no such store.
 */
export const storeHostForSubdomain = memo(findStoreHostBySubdomain);

/** A name a store had before it was renamed → that store. Asked only when no store has the name now. */
export const renamedStoreHost = memo(findRenamedStoreHost);

/** `faster-eg.com` → its store ("faster" and its languages), for an active custom domain of an approved store. */
export const storeHostForCustomDomain = memo(findStoreHostByCustomDomain);

/**
 * Whether the store shows a product at this address, keyed
 * `{subdomain}/{locale}/{slug}` (lib/store-product-exists.server.ts). Only a
 * hint for how the page is sent: the page itself decides what it shows, so a
 * stale or failed answer never hides a product.
 */
export const storeProductAt = memo(async (key: string) => {
  const [subdomain = "", locale = "", slug = ""] = key.split("/");
  return (await storeShowsProduct(subdomain, locale, slug)) || null;
});

const READY_TTL_MS = 60_000;
let readyLanguages: { value: ReadonlySet<string>; expires: number } | null = null;

/**
 * The extra store languages whose shared storefront UI words are ready
 * (ROADMAP.md F-144a): only those are routed under their prefix. Kept in
 * memory for a minute like the lookups above (the proxy can't use the Data
 * Cache). A failed query keeps what was known, else nothing is ready: a
 * store then shows its default language, never a 500.
 */
export async function readyStoreLanguages(): Promise<ReadonlySet<string>> {
  const now = Date.now();
  if (readyLanguages && readyLanguages.expires > now) return readyLanguages.value;
  try {
    const { queryReadyStorefrontUiLanguages } = await import("@workspace/lib/i18n/storefront-ui/server");
    readyLanguages = { value: new Set(await queryReadyStorefrontUiLanguages()), expires: now + READY_TTL_MS };
    return readyLanguages.value;
  } catch (error) {
    console.error("Ready store languages lookup failed:", error);
    // Not retried on every request: try again after the miss TTL.
    readyLanguages = { value: readyLanguages?.value ?? new Set(), expires: now + MISS_TTL_MS };
    return readyLanguages.value;
  }
}

