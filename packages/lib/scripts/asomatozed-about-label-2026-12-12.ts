/**
 * One-off (owner request, 2026-12-12): the store `asomatozed` still showed the
 * template's sample brand in "عن حِلية" / "About Hilya" (header menus, footer
 * menu, about page). They become "من نحن" / "About us". Saved through the
 * builder's own functions, published with publishStoreSite and purged through
 * the store host.
 *
 * Dry run by default. `--apply` saves, publishes and purges.
 *
 * Usage (from packages/lib):
 *   npx tsx --env-file=../../apps/dashboard/.env scripts/asomatozed-about-label-2026-12-12.ts [--apply]
 */
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@workspace/db";
import { storePages, stores } from "@workspace/db/schema";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { publishStoreSite, saveStoreChrome, saveStorePageDraft } from "../src/store-sites/server";
import { storeUrl } from "../src/storefront";

const apply = process.argv.includes("--apply");
const SUBDOMAIN = "asomatozed";
const ALLOWED = storeSectionRegistry.allowedSections();

/** Renames the sample brand in every string of a JSON value; returns the copy and the count. */
function rename<T>(value: T): { value: T; count: number } {
  let count = 0;
  const text = JSON.stringify(value)
    .replace(/عن حِلية/g, () => (count++, "من نحن"))
    .replace(/About Hilya/g, () => (count++, "About us"));
  if (/حِلية|حلية|Hilya/.test(text)) throw new Error("Another use of the sample brand is left; check by hand.");
  return { value: JSON.parse(text) as T, count };
}

async function loadStore() {
  const [store] = await db
    .select({ id: stores.id, sellerId: stores.sellerId, header: stores.sharedHeader, footer: stores.sharedFooter, chromeVersion: stores.chromeVersion })
    .from(stores)
    .where(and(eq(stores.subdomain, SUBDOMAIN), isNull(stores.deletedAt)))
    .limit(1);
  if (!store) throw new Error("Store not found.");
  return store;
}

async function main() {
  const store = await loadStore();
  const [about] = await db
    .select({ id: storePages.id, version: storePages.draftVersion, content: storePages.draftContent })
    .from(storePages)
    .where(and(eq(storePages.storeId, store.id), eq(storePages.slug, "about")))
    .limit(1);
  if (!about) throw new Error("About page missing.");

  const header = rename(store.header);
  const footer = rename(store.footer);
  const page = rename(about.content);
  console.log(`renames: header ${header.count}, footer ${footer.count}, about ${page.count}`);
  if (!apply) return console.log("Dry run: nothing saved.");

  const r1 = await saveStoreChrome(store.sellerId, store.id, "header", header.value, store.chromeVersion ?? 0, { allowedSections: ALLOWED });
  if (!r1.success) throw new Error(`Header save failed: ${JSON.stringify(r1).slice(0, 400)}`);
  const fresh = await loadStore();
  const r2 = await saveStoreChrome(store.sellerId, store.id, "footer", footer.value, fresh.chromeVersion ?? 0, { allowedSections: ALLOWED });
  if (!r2.success) throw new Error(`Footer save failed: ${JSON.stringify(r2).slice(0, 400)}`);
  const r3 = await saveStorePageDraft(store.sellerId, store.id, about.id, page.value, about.version, { allowedSections: ALLOWED });
  if (!r3.success) throw new Error(`About save failed: ${JSON.stringify(r3).slice(0, 400)}`);

  const pub = await publishStoreSite(store.sellerId, store.id, store.sellerId, { allowedSections: ALLOWED });
  console.log("publish", JSON.stringify(pub).slice(0, 400));
  if (!pub.success) throw new Error("Publish failed.");

  if (!process.env.REVALIDATE_SECRET) return console.log("purge skipped: no secret in env");
  const res = await fetch(`${storeUrl(SUBDOMAIN)}/api/revalidate`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-revalidate-secret": process.env.REVALIDATE_SECRET },
    body: JSON.stringify({
      tags: [`store:site:${store.sellerId}:${store.id}`, `seller:subdomain:${SUBDOMAIN}`, `store:catalog:${store.sellerId}:${store.id}`],
      paths: [],
      from: "backend",
      ts: Date.now(),
    }),
  });
  console.log("purge", res.status);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
