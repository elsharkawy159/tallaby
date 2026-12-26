/**
 * Which store a dashboard build fills (ROADMAP.md F-158a). Signup already makes
 * a seller's first store, so on the Free plan (one store) a build that always
 * made a new one could never finish. Pure: the caller passes the session
 * seller's own stores, and whether each was ever published.
 */

export type TargetStore = { id: string; status: string; neverPublished: boolean };

export type BuildTarget =
  /** Fill this store. Null: there is room for a new one, so the build makes it. */
  | { ok: true; storeId: string | null }
  | { ok: false; error: "storeLimit" | "storePublished" | "badInput" };

const canFill = (store: TargetStore) => store.status === "active" && store.neverPublished;

/**
 * `requested`: the store the seller started from. It must be theirs, and never
 * published: a live store is never overwritten. With none, a new store is made
 * while the plan has room; at the limit, the one store that can still be filled
 * is used, and with none or several the seller is told instead of us guessing.
 */
export function pickBuildTarget(stores: readonly TargetStore[], maxStores: number, requested: string | null): BuildTarget {
  if (requested) {
    const store = stores.find((item) => item.id === requested);
    if (!store) return { ok: false, error: "badInput" };
    return canFill(store) ? { ok: true, storeId: store.id } : { ok: false, error: "storePublished" };
  }
  if (stores.length < maxStores) return { ok: true, storeId: null };
  const open = stores.filter(canFill);
  return open.length === 1 ? { ok: true, storeId: open[0]!.id } : { ok: false, error: "storeLimit" };
}

/** What signup already asked: used when the seller's own words don't say otherwise. */
export function signupName(store: { name: string; subdomain: string }, isAutoSubdomain: (subdomain: string) => boolean): string | null {
  const name = store.name.trim();
  if (name.length < 2) return null;
  // A name made from a random address (store-1a2b3c) is not one the seller chose.
  const plain = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return isAutoSubdomain(store.subdomain) && plain(name) === plain(store.subdomain) ? null : name.slice(0, 80);
}
