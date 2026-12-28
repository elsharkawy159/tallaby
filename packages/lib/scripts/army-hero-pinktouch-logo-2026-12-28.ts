/**
 * One-off (owner request, 2026-12-28), two stores:
 *
 * - `for-army-store`: its home hero had been moved above the header ("Move
 *   above header"), so it covered every page while scrolling. It goes back to
 *   the top of the home page with the editor's own "Move to page", then the
 *   site is published. Refused when the drafts hold anything not live yet.
 * - `pinktouch`: the new logo is uploaded and saved in Store settings. The
 *   store is not published, and this does not publish it.
 *
 * Dry run by default. `--apply` writes and purges. Undo: restore the previous
 * revision of `for-army-store` in the editor's history; clear the logo of
 * `pinktouch` in Store settings (it had none).
 *
 * Usage (from packages/lib):
 *   npx tsx --env-file=../../apps/dashboard/.env scripts/army-hero-pinktouch-logo-2026-12-28.ts <logo.webp> [--apply]
 */
import fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@workspace/db";
import { storePages, storeSiteRevisions, stores } from "@workspace/db/schema";
import type { SectionInstance } from "@workspace/store-sections";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { topBarToSection } from "../../store-editor/src/lib/top-bar.lib";
import { publishStoreSite, saveStoreChrome, saveStorePageDraft } from "../src/store-sites/server";
import { updateStoreSettings } from "../src/stores/server";

const apply = process.argv.includes("--apply");
const logoFile = process.argv.slice(2).find((a) => !a.startsWith("--"));
const { NEXT_PUBLIC_SUPABASE_URL: SUPA, SUPABASE_SERVICE_ROLE_KEY: KEY, REVALIDATE_SECRET } = process.env;
if (!logoFile || !SUPA || !KEY) throw new Error("Usage: <logo.webp> [--apply], with the production env.");
const opts = { allowedSections: storeSectionRegistry.allowedSections() };

type Result<T> = { success: true; data: T } | { success: false; error: string };
function must<T>(what: string, result: Result<T>): T {
  if (!result.success) throw new Error(`${what}: ${JSON.stringify(result).slice(0, 400)}`);
  return result.data;
}

async function loadStore(subdomain: string) {
  const [store] = await db.select().from(stores).where(and(eq(stores.subdomain, subdomain), isNull(stores.deletedAt))).limit(1);
  if (!store) throw new Error(`${subdomain}: not found`);
  return store;
}

async function purge(store: { id: string; sellerId: string; subdomain: string }) {
  if (!REVALIDATE_SECRET) return console.log("purge skipped: no secret in env");
  const res = await fetch(`https://${store.subdomain}.mytallaby.com/api/revalidate`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-revalidate-secret": REVALIDATE_SECRET },
    body: JSON.stringify({
      tags: [`store:site:${store.sellerId}:${store.id}`, `seller:subdomain:${store.subdomain}`, `store:catalog:${store.sellerId}:${store.id}`],
      paths: [],
      from: "backend",
      ts: Date.now(),
    }),
  });
  console.log("purge", store.subdomain, res.status);
}

async function moveHeroBack() {
  const store = await loadStore("for-army-store");
  const pages = await db.select().from(storePages).where(eq(storePages.storeId, store.id));
  const [live] = await db.select().from(storeSiteRevisions).where(eq(storeSiteRevisions.id, store.publishedRevisionId!)).limit(1);
  const snapshot = live!.snapshot as { header: unknown; footer: unknown; pages: { id: string; content: unknown }[] };
  const sameAsLive =
    isDeepStrictEqual(store.sharedHeader, snapshot.header) &&
    isDeepStrictEqual(store.sharedFooter, snapshot.footer) &&
    pages.every((page) => isDeepStrictEqual(page.draftContent, snapshot.pages.find((p) => p.id === page.id)?.content));
  if (!sameAsLive) throw new Error("for-army-store: the drafts hold changes that are not live; look before publishing.");

  const home = pages.find((page) => page.isHome)!;
  const content = home.draftContent as { sections: SectionInstance[] };
  const moved = topBarToSection(store.sharedHeader as SectionInstance, "section-hero", {
    sectionTaken: (id) => content.sections.some((section) => section.id === id),
    makeSectionId: () => "barber-hero-back",
    makeNodeId: () => "section-hero-back",
  });
  if (!moved) throw new Error("for-army-store: the hero is not above the header any more.");
  const next = { ...content, sections: [moved.section, ...content.sections] };
  console.log("home:", next.sections.map((s) => s.id).join(", "), "| header rows:", moved.header.componentTree![0]!.children.map((c) => c.id).join(", "));
  if (!apply) return;

  await db.transaction(async (tx) => {
    must("header", await saveStoreChrome(store.sellerId, store.id, "header", moved.header, store.chromeVersion, opts, tx));
    must("home", await saveStorePageDraft(store.sellerId, store.id, home.id, next, home.draftVersion, opts, tx));
    console.log("published", must("publish", await publishStoreSite(store.sellerId, store.id, store.sellerId, opts, tx)));
  });
  await purge(store);
}

async function setLogo() {
  const store = await loadStore("pinktouch");
  const path = `sellers/logos/${store.sellerId}/pink-touch-logo-2026-12-28.webp`;
  const logoUrl = `${SUPA}/storage/v1/object/public/${path}`;
  console.log("logo:", store.logoUrl, "->", logoUrl);
  if (!apply) return;
  const res = await fetch(`${SUPA}/storage/v1/object/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, apikey: KEY!, "Content-Type": "image/webp", "x-upsert": "true", "Cache-Control": "max-age=31536000" },
    body: fs.readFileSync(logoFile!),
  });
  if (!res.ok) throw new Error(`upload: ${res.status} ${(await res.text()).slice(0, 200)}`);
  must("logo", await updateStoreSettings(store.sellerId, store.id, { logoUrl }));
  await purge(store);
}

moveHeroBack()
  .then(setLogo)
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
