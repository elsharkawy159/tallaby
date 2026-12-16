/**
 * One-off (owner request, 2026-12-12): the home page of the store `asomatozed`
 * opens with a category picker, as in the owner's screenshot: a cream hero with
 * a kicker, title, line, one chip per store category (each opens that category's
 * products), a "Shop now" button and the store logo on a soft panel.
 *
 * The new hero replaces the template's photo hero and its captioned categories;
 * the products grid and category rows below stay. The heading font becomes
 * Noto Kufi Arabic (the screenshot's look). Saved through the builder's own
 * functions, published with publishStoreSite and purged like Admin's Publish.
 *
 * Dry run by default (validates only). `--apply` saves, publishes and purges.
 *
 * Usage (from packages/lib):
 *   npx tsx --env-file=../../apps/dashboard/.env scripts/asomatozed-home-2026-12-12.ts [--apply]
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { storeDesignSystems, storePages, stores } from "@workspace/db/schema";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { validatePageContent } from "@workspace/store-sections/config";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { publishStoreSite, saveStoreDesignSystem, saveStorePageDraft } from "../src/store-sites/server";
import { storeUrl } from "../src/storefront";

const apply = process.argv.includes("--apply");
const SUBDOMAIN = "asomatozed";
const ALLOWED = storeSectionRegistry.allowedSections();
const ID = "asomatozed-hero-categories";
const C = { paper: "#fbf4ea", ink: "#2d3135", gold: "#8b6a33", chip: "#a9824a", arrow: "#c9a35f", panel: "#f0e2cc", line: "#4b4f53" };

/** Chips in screenshot order; each names its store category (by current name). */
const CHIPS = [
  { ar: "عقود", en: "Necklaces", category: "Necklace" },
  { ar: "أساور", en: "Bracelets", category: "Bracelets" },
  { ar: "إنسيالات", en: "Anklets", category: "أنسيال" },
  { ar: "سبح حريمي ورجالي", en: "Prayer beads", category: "سبح" },
  { ar: "إكسسوارات أطفال", en: "Kids' accessories", category: "اكسسورات أطفال" },
];

let n = 0;
const node = (type: string, props: Record<string, unknown>, style: Record<string, unknown> = {}, children: unknown[] = [], breakpointStyles?: Record<string, unknown>) => ({
  id: `${ID}-n${++n}`,
  type,
  props,
  style,
  children,
  ...(breakpointStyles && { breakpointStyles }),
});
const tr = (key: string, ar: string, en: string) => ({ [key]: ar, translations: { en: { [key]: en } } });

function heroSection(categoryIds: string[], logoUrl: string | null) {
  n = 0;
  const chips = CHIPS.map((chip, i) =>
    node(
      "linkBlock",
      { href: `/products?category=${categoryIds[i]}`, ...tr("label", chip.ar, chip.en) },
      { color: C.gold, borderWidth: 1, borderColor: C.chip, radius: 999, paddingTop: 8, paddingBottom: 8, paddingStart: 20, paddingEnd: 20, hover: { background: C.panel } },
      [node("text", tr("text", chip.ar, chip.en), { color: C.gold, fontSize: "lg", fontFamily: "heading", fontWeight: "medium" }, [], { mobile: { fontSize: "md" } })],
      { mobile: { paddingStart: 16, paddingEnd: 16, paddingTop: 6, paddingBottom: 6 } },
    ),
  );
  const copy = node("vFlex", tr("label", "النص", "Copy"), { gap: 20, alignItems: "center", maxWidth: "760px", marginStart: 0, marginEnd: 0 }, [
    node("text", { role: "eyebrow", ...tr("text", "هاند ميد بكل حب", "Handmade with love") }, { color: C.gold, fontSize: "lg", fontFamily: "heading", fontWeight: "medium", textAlign: "center" }),
    node(
      "heading",
      { role: "title", level: "h1", ...tr("text", "تحفة تعيش معاكي وتفكرك بينا", "A piece that stays with you") },
      { color: C.ink, fontSize: "display-md", fontFamily: "heading", fontWeight: "bold", lineHeight: "snug", textAlign: "center", maxWidth: "620px" },
      [],
      { mobile: { maxWidth: "340px" } },
    ),
    node("paragraph", { role: "subtitle", ...tr("text", "بنهتم بالتفاصيل، وبنعمل كل قطعة بكل حب.", "We care about the details and make every piece with love.") }, { color: C.line, fontSize: "lg", fontFamily: "heading", textAlign: "center" }, [], { mobile: { fontSize: "md" } }),
    node("hFlex", tr("label", "الأقسام", "Categories"), { gap: 12, wrap: true, alignItems: "center", justifyContent: "center", paddingTop: 4 }, chips, { mobile: { gap: 10 } }),
    node(
      "linkBlock",
      { href: "/products", role: "cta", ...tr("label", "تسوّقي الآن", "Shop now") },
      { background: C.ink, color: "white", radius: 999, paddingTop: 14, paddingBottom: 14, paddingStart: 40, paddingEnd: 40, marginTop: 8, hover: { opacity: 90 } },
      [
        node("hFlex", tr("label", "الزر", "Button"), { gap: 12, wrap: false, alignItems: "center" }, [
          node("text", tr("text", "تسوّقي الآن", "Shop now"), { color: "white", fontSize: "lg", fontFamily: "heading", fontWeight: "bold" }),
          node("icon", { name: "arrow" }, { color: C.arrow, fontSize: "md" }),
        ]),
      ],
    ),
  ]);
  const panel = logoUrl
    ? node("div", tr("label", "الشعار", "Logo panel"), { background: C.panel, radius: 48, marginTop: 40, paddingTop: 0, paddingBottom: 0, overflow: "hidden" }, [
        node("hFlex", tr("label", "الوسط", "Center"), { justifyContent: "center" }, [
          node("image", { role: "image", src: logoUrl, ...tr("alt", "شعار Asomatozed", "Asomatozed logo") }, { width: "56%", maxWidth: "440px", aspectRatio: "square", objectFit: "cover", radius: 0 }, [], { mobile: { width: "56%" } }),
        ]),
      ], { mobile: { radius: 32, marginTop: 32 } })
    : null;
  return {
    id: ID,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      node(
        "section",
        { motion: 2, ...tr("label", "اختيار القسم", "Category picker") },
        { background: C.paper, paddingTop: 56, paddingBottom: 0 },
        [node("container", tr("label", "الحاوية", "Container"), { paddingTop: 0, paddingBottom: 0 }, [node("vFlex", tr("label", "المحتوى", "Content"), { alignItems: "center", gap: 0 }, [copy]), ...(panel ? [panel] : [])])],
        { mobile: { paddingTop: 40, paddingBottom: 0 } },
      ),
    ],
  };
}

async function main() {
  const [store] = await db.select({ id: stores.id, sellerId: stores.sellerId, logoUrl: stores.logoUrl }).from(stores).where(and(eq(stores.subdomain, SUBDOMAIN), isNull(stores.deletedAt))).limit(1);
  if (!store) throw new Error("Store not found.");
  const [home] = await db.select({ id: storePages.id, version: storePages.draftVersion, content: storePages.draftContent }).from(storePages).where(and(eq(storePages.storeId, store.id), eq(storePages.isHome, true))).limit(1);
  const [ds] = await db.select().from(storeDesignSystems).where(eq(storeDesignSystems.storeId, store.id)).limit(1);
  if (!home || !ds) throw new Error("Home page or design system missing.");

  const rows = [...(await db.execute<{ id: string; name: string }>(sql`select id, name from seller_product_categories where store_id = ${store.id}`))];
  const ids = CHIPS.map((c) => {
    const row = rows.find((r) => r.name === c.category);
    if (!row) throw new Error(`Category ${c.category} missing.`);
    return row.id;
  });

  const drop = new Set(["jewelry-warm-hero-fullbleed", "jewelry-warm-categories-captioned", ID]);
  const kept = ((home.content as { sections: { id: string }[] }).sections ?? []).filter((s) => !drop.has(s.id));
  const content = { sections: [heroSection(ids, store.logoUrl), ...kept] };

  const page = validatePageContent(content, { allowedSections: ALLOWED, serverChecks: CODE_SERVER_CHECKS });
  if (!page.success) {
    console.error(JSON.stringify(page.issues, null, 1).slice(0, 6000));
    throw new Error("Validation failed.");
  }
  const designSystem = {
    colors: ds.colors,
    typography: { ...(ds.typography as object), headingFont: "Noto Kufi Arabic" },
    spacing: ds.spacing,
    ...(ds.motion ? { motion: ds.motion } : {}),
  };
  console.log(`valid: ${content.sections.map((s) => s.id).join(", ")}; chips ${JSON.stringify(ids)}`);
  if (!apply) return console.log("Dry run: nothing saved.");

  const r1 = await saveStoreDesignSystem(store.sellerId, store.id, designSystem, ds.version);
  const r2 = await saveStorePageDraft(store.sellerId, store.id, home.id, content, home.version, { allowedSections: ALLOWED });
  console.log(JSON.stringify({ designSystem: r1, home: r2 }));
  if (!r1.success || !r2.success) throw new Error("Save failed; not publishing.");

  const pub = await publishStoreSite(store.sellerId, store.id, store.sellerId, { allowedSections: ALLOWED });
  console.log("publish", JSON.stringify(pub).slice(0, 600));
  if (!pub.success) throw new Error("Publish failed.");

  // The store's own host reaches the storefront app (www.tallaby.com answered 200 but left the page cached).
  const base = process.env.ECOMMERCE_REVALIDATE_URL || storeUrl(SUBDOMAIN);
  if (process.env.REVALIDATE_SECRET) {
    const origin = base;
    const res = await fetch(`${origin.replace(/\/+$/, "")}/api/revalidate`, {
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
  } else console.log("purge skipped: no storefront URL or secret in env");
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
