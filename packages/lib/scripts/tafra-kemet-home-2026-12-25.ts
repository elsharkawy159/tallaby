/**
 * One-off (owner request, 2026-12-25): the live site of the store
 * `tafra-kemet710`. The seller sent the words for three hero slides and asked
 * for the hero to come first.
 *
 * Home: the hero carousel is first with exactly the seller's three slides (the
 * words sit beside the photo, never over the logos printed on it); its second
 * copy and the one-tile categories section go; products are shown per brand
 * and as savings packs instead of the same four products twice; the three
 * videos leave the hero for their own row, with covers, so nothing big loads
 * first. Header, footer, About and the empty "difference" page are tidied with
 * the seller's own words. Saved through the builder's own functions.
 *
 * `stores.settings.heroBanners` ("Design always wins") held seven banners and
 * would redraw the hero with seven slides, so it is set to the same three.
 *
 * Dry run by default (validates only). `--apply` uploads the media, then saves
 * and publishes in one transaction and purges. Undo: restore revision 10 in
 * the editor's history and put the old banners back in Website › Design.
 *
 * Usage (from packages/lib):
 *   npx tsx --env-file=../../apps/dashboard/.env scripts/tafra-kemet-home-2026-12-25.ts <media dir> [--apply]
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@workspace/db";
import { products, storeDesignSystems, storePages, stores } from "@workspace/db/schema";
import { validatePageContent } from "@workspace/store-sections/config";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { publishStoreSite, saveStoreChrome, saveStoreDesignSystem, saveStorePageDraft } from "../src/store-sites/server";

// Required, not imported: Node finds no named exports in `@workspace/cache` when tsx loads it as ESM.
const { setStoreHeroBanners } = createRequire(import.meta.url)("../src/stores/hero-banners.server") as typeof import("../src/stores/hero-banners.server");

const apply = process.argv.includes("--apply");
const mediaDir = process.argv.slice(2).find((a) => !a.startsWith("--"));
const { NEXT_PUBLIC_SUPABASE_URL: SUPA, SUPABASE_SERVICE_ROLE_KEY: KEY } = process.env;
if (!mediaDir || !SUPA || !KEY) throw new Error("Usage: <media dir> [--apply], with the production env.");

const SUBDOMAIN = "tafra-kemet710";
const STAMP = "home-2026-12-25";
const ALLOWED = storeSectionRegistry.allowedSections();
const DIFFERENCE = "what-is-the-difference-between-tafra-and-kemet-products";

type Node = { id: string; type: string; props: Record<string, unknown>; style?: Record<string, unknown>; children: Node[]; breakpointStyles?: Record<string, unknown> };
type Section = { id: string; sectionId: string; version: number; source?: string; props: Record<string, unknown>; componentTree: Node[] };
type T = { ar: string; en: string };
const L = (ar: string, en: string): T => ({ ar, en });
type Opts = { style?: Record<string, unknown>; mobile?: Record<string, unknown>; tablet?: Record<string, unknown> };

/** Node ids are `<section id>-k<n>`. */
function builder(prefix: string) {
  let n = 0;
  const node = (type: string, props: Record<string, unknown>, text: Record<string, T>, o: Opts = {}, children: Node[] = []): Node => ({
    id: `${prefix}-k${++n}`,
    type,
    props: {
      ...props,
      ...Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.ar])),
      ...(Object.keys(text).length && { translations: { en: Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.en])) } }),
    },
    ...(o.style && { style: o.style }),
    children,
    ...((o.mobile || o.tablet) && { breakpointStyles: { ...(o.tablet && { tablet: o.tablet }), ...(o.mobile && { mobile: o.mobile }) } }),
  });
  const box = (type: string, label: T, children: Node[], o: Opts = {}) => node(type, {}, { label }, o, children);
  const section = (label: T, children: Node[], o: Opts = {}) => node("section", { motion: 2 }, { label }, o, [box("container", L("الحاوية", "Container"), children)]);
  const heading = (text: T, level: string, o: Opts = {}, props = {}) => node("heading", { level, ...props }, { text }, o);
  const paragraph = (text: T, o: Opts = {}, props = {}) => node("paragraph", props, { text }, o);
  const image = (src: string, alt: T, o: Opts = {}, props = {}) => node("image", { src, ...props }, { alt }, o);
  const button = (label: T, href: string, o: Opts = {}, props = {}) => node("button", { href, variant: "solid", ...props }, { label }, o);
  const link = (label: T, href: string) =>
    node("linkBlock", { href }, { label }, { style: { color: "foreground", paddingTop: 10, paddingBottom: 10, paddingStart: 0, paddingEnd: 0 } }, [
      box("hFlex", L("نص الرابط", "Link text"), [node("text", {}, { text: label }, { style: { fontSize: "sm", fontWeight: "semibold" } }), node("icon", { name: "arrow" }, {}, { style: { color: "primary", fontSize: "md" } })], { style: { gap: 6, wrap: false } }),
    ]);
  return { node, box, section, heading, paragraph, image, button, link };
}
const wrap = (id: string, tree: Node, source?: string): Section => ({ id, sectionId: "custom-section", version: 1, props: {}, ...(source && { source }), componentTree: [tree] });

async function upload(sellerId: string, file: string): Promise<string> {
  const key = `${sellerId}/${STAMP}/${file}`;
  if (apply) {
    const res = await fetch(`${SUPA}/storage/v1/object/products/${key}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${KEY}`, apikey: KEY!, "Content-Type": "image/jpeg", "x-upsert": "true", "Cache-Control": "max-age=31536000" },
      body: fs.readFileSync(path.join(mediaDir!, file)),
    });
    if (!res.ok) throw new Error(`upload ${file}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  }
  return `${SUPA}/storage/v1/object/public/products/${key}`;
}

/** The seller's words, as sent on 2026-12-13; every link opens that brand's products. */
const KEMET = "/products?search=كيمت";
const TAFRA = "/products?search=طفرة";
const ORDER = L("اطلب الآن", "Order now");
const SLIDES: { title: T; lead?: T; text: T; close: T; href: string; alt: T; ratio: string }[] = [
  {
    title: L("كيمت وطفرة.. طعم أصيل لكل بيت ❤️", "Kemet and Tafra: authentic taste for every home ❤️"),
    lead: L("سمنة وزبدة بمذاق يرضي كل الأذواق", "Ghee and butter for every taste"),
    text: L(
      "اختار منتجاتك المفضلة من كيمت وطفرة، واستمتع بالجودة والطعم الأصيل والاختيارات اللي تناسب احتياجات بيتك.",
      "Pick your favourites from Kemet and Tafra, and enjoy the quality, the authentic taste and the choices that suit your home.",
    ),
    close: L("اطلب الآن واستمتع بتجربة تسوق سهلة.", "Order now and enjoy easy shopping."),
    href: "/products",
    alt: L("سمنة وزبدة كيمت وطفرة", "Kemet and Tafra ghee and butter"),
    ratio: "wide",
  },
  {
    title: L("طفرة.. طعم فلاحي يرجّعك للأصل ❤️", "Tafra: a farmhouse taste that takes you back ❤️"),
    text: L("مذاق أصيل وجودة مميزة ونسبة عالية من دسم اللبن، بسعر يناسب بيتك.", "Authentic taste, fine quality and plenty of milk fat, at a price that suits your home."),
    close: L("طفرة.. طعم راجع للأصل.", "Tafra: back to the original taste."),
    href: TAFRA,
    alt: L("سمنة وزبدة طفرة", "Tafra ghee and butter"),
    ratio: "landscape",
  },
  {
    title: L("كيمت.. أصالة دسم اللبن في كل تفصيلة ❤️", "Kemet: real milk fat in every detail ❤️"),
    text: L("منتجات السمنة والزبدة المعتمدة على دسم اللبن فقط، دون إضافة زيوت نباتية.", "Ghee and butter made with milk fat only, with no added vegetable oils."),
    close: L("كيمت.. فخر الصناعة المصرية لكل بيت.", "Kemet: the pride of Egyptian industry, for every home."),
    href: KEMET,
    alt: L("سمنة وزبدة كيمت", "Kemet ghee and butter"),
    ratio: "landscape",
  },
];

function heroSection(photos: string[]): Section {
  const id = "tallaby-classic-hero-carousel";
  const b = builder(id);
  const slides = SLIDES.map((s, i) =>
    b.box(
      "slide",
      L("شريحة", "Slide"),
      [
        b.box(
          "container",
          L("الحاوية", "Container"),
          [
            b.box(
              "hFlex",
              L("المحتوى", "Content"),
              [
                b.box("div", L("الصورة", "Photo"), [b.image(photos[i]!, s.alt, { style: { width: "100%", aspectRatio: s.ratio, objectFit: "cover", radius: 24 }, mobile: { aspectRatio: "landscape", radius: 16 } }, { role: "image" })], {
                  style: { width: "54%", radius: 24, overflow: "hidden" }, // the slide photo zooms slowly: keep it in its frame
                  mobile: { width: "100%", radius: 16 },
                }),
                b.box(
                  "vFlex",
                  L("النص", "Copy"),
                  [
                    b.heading(s.title, i === 0 ? "h1" : "h2", { style: { color: "foreground", fontSize: "display-sm", fontWeight: "bold", lineHeight: "snug" } }, { role: "title" }),
                    ...(s.lead ? [b.paragraph(s.lead, { style: { color: "primary", fontSize: "xl", fontWeight: "semibold" }, mobile: { fontSize: "lg" } })] : []),
                    b.paragraph(s.text, { style: { color: "foreground", fontSize: "lg", lineHeight: "relaxed" }, mobile: { fontSize: "md" } }, { role: "subtitle" }),
                    b.paragraph(s.close, { style: { color: "foreground", fontSize: "lg", fontWeight: "semibold" }, mobile: { fontSize: "md" } }),
                    b.button(ORDER, s.href, { style: { marginTop: 8, radius: 999, fontWeight: "bold", paddingStart: 36, paddingEnd: 36 } }, { role: "cta" }),
                  ],
                  { style: { gap: 16, alignItems: "start", width: "40%", paddingEnd: 40 }, mobile: { gap: 10, width: "100%", paddingEnd: 0 } },
                ),
              ],
              { style: { gap: 48, wrap: false, alignItems: "center", justifyContent: "between" }, mobile: { gap: 20, direction: "column", alignItems: "start" } },
            ),
          ],
          { style: { paddingTop: 48, paddingBottom: 80 }, mobile: { paddingTop: 16, paddingBottom: 72 } },
        ),
      ],
      { style: { gap: 0, position: "relative", minHeight: 0, background: "secondary", justifyContent: "center" }, mobile: { justifyContent: "start" } },
    ),
  );
  const root = b.node("section", { motion: 2 }, { label: L("البانرات", "Banners") }, { style: { background: "secondary", paddingTop: 0, paddingBottom: 0 } }, [
    b.node("carousel", { autoplay: true, interval: 7, controls: "sides" }, { label: L("الشرائح", "Slides") }, {}, slides),
  ]);
  return wrap(id, root, "tallaby-classic-hero-carousel@2");
}

function productsSection(id: string, title: T, line: T, href: string, ids: string[], background?: string): Section {
  const b = builder(id);
  const bound = (type: string, bind: string, text: T, style: Record<string, unknown>) => b.node(type, { bind }, { text }, { style });
  const flat = { paddingTop: 0, paddingBottom: 0, paddingStart: 0, paddingEnd: 0 };
  const card = b.box(
    "vFlex",
    L("بطاقة المنتج", "Product card"),
    [
      b.box(
        "div",
        L("الصورة", "Photo"),
        [
          b.node("linkBlock", { bind: "href", href: "/products" }, { label: L("صورة المنتج", "Product photo") }, { style: { ...flat, radius: 16, overflow: "hidden", background: "background", borderColor: "border", borderWidth: 1 } }, [
            b.node("image", { bind: "image", src: "" }, { alt: L("اسم المنتج", "Product name") }, { style: { width: "100%", objectFit: "contain", aspectRatio: "square" } }),
          ]),
          b.node("badge", { bind: "discount" }, { text: L("خصم ٢٠٪", "20% Off") }, {
            style: { color: "primaryInk", background: "primary", radius: 999, fontSize: "xs", fontWeight: "semibold", position: "absolute", insetTop: "10px", insetStart: "10px", paddingTop: 3, paddingBottom: 3, paddingStart: 9, paddingEnd: 9 },
          }),
        ],
        { style: { ...flat, position: "relative" } },
      ),
      b.box(
        "vFlex",
        L("المعلومات", "Details"),
        [
          b.node("linkBlock", { bind: "href", href: "/products" }, { label: L("اسم المنتج", "Product name") }, { style: { ...flat, color: "foreground", minHeight: 40 } }, [bound("text", "title", L("اسم المنتج", "Product name"), { fontSize: "sm", fontWeight: "medium", lineClamp: 2, lineHeight: "snug" })]),
          b.box("hFlex", L("السعر", "Price"), [bound("text", "price", L("٢٥٠ ج.م", "EGP 250"), { fontSize: "md", fontWeight: "bold" }), bound("text", "compareAtPrice", L("٣٠٠ ج.م", "EGP 300"), { color: "muted", fontSize: "xs" })], { style: { gap: 8, alignItems: "center" } }),
        ],
        { style: { gap: 6 } },
      ),
      b.node("addToCart", {}, { label: L("أضف للسلة", "Add to cart") }, { style: { width: "100%" } }),
    ],
    { style: { gap: 12 }, mobile: { gap: 10 } },
  );
  const root = b.section(
    title,
    [
      b.box("hFlex", L("رأس القسم", "Section head"), [
        b.box("vFlex", L("العنوان", "Heading"), [b.heading(title, "h2", { style: { fontSize: "4xl", lineHeight: "tight" }, mobile: { fontSize: "2xl" } }, { role: "title" }), b.paragraph(line, { style: { color: "muted", fontSize: "md" } })], { style: { gap: 8 } }),
        b.link(L("عرض الكل", "View all"), href),
      ], { style: { gap: 24, wrap: false, alignItems: "end", justifyContent: "between", marginBottom: 36 }, mobile: { gap: 12, marginBottom: 20 } }),
      b.node("productList", { role: "items", source: "selected", productIds: ids, limit: ids.length }, { label: L("المنتجات", "Products") }, { style: { gap: 28, columns: 4 }, tablet: { gap: 20, columns: 4 }, mobile: { gap: 14, columns: 2 } }, [card]),
    ],
    { style: { paddingTop: 72, paddingBottom: 72, ...(background && { background }) }, mobile: { paddingTop: 44, paddingBottom: 44 } },
  );
  return wrap(id, root);
}

/** The seller's own words about each brand (they were the footer's long text). */
const BRANDS = {
  kemet: {
    name: L("كيمت", "Kemet"),
    text: L(
      "تتميز منتجات كيمت باعتمادها على دسم اللبن الخالص فقط، دون أي إضافات نهائيًا، مع الاهتمام بمراحل التصنيع للحفاظ على الطعم الأصيل والقوام المميز.",
      "Kemet products are made with pure milk fat only, with no additives at all, and with care at every step to keep the authentic taste and distinctive texture.",
    ),
    cta: L("تسوّق منتجات كيمت", "Shop Kemet"),
    href: KEMET,
  },
  tafra: {
    name: L("طفرة", "Tafra"),
    text: L(
      "تقدم طفرة منتجات الزبدة والسمنة بمذاقها الفلاحي الأصيل، وجودة مميزة ونسبة عالية من دسم اللبن، لتجمع بين الطعم المحبوب والسعر الاقتصادي المناسب.",
      "Tafra offers butter and ghee with an authentic farmhouse taste, fine quality and plenty of milk fat, bringing together the taste you love and an economical price.",
    ),
    cta: L("تسوّق منتجات طفرة", "Shop Tafra"),
    href: TAFRA,
  },
};

function brandsSection(id: string, photo: string, withLink: boolean): Section {
  const b = builder(id);
  const card = (x: (typeof BRANDS)["kemet"]) =>
    b.box("vFlex", x.name, [b.heading(x.name, "h3", { style: { fontSize: "2xl", fontWeight: "bold" } }), b.paragraph(x.text, { style: { color: "foreground", lineHeight: "relaxed" } }), b.link(x.cta, x.href)], {
      style: { gap: 8, alignItems: "start", background: "secondary", radius: 20, paddingTop: 24, paddingBottom: 14, paddingStart: 28, paddingEnd: 28 },
      mobile: { paddingStart: 20, paddingEnd: 20, paddingTop: 20 },
    });
  const root = b.section(
    L("كيمت وطفرة", "Kemet and Tafra"),
    [
      b.box("hFlex", L("رأس القسم", "Section head"), [
        b.heading(L("كيمت وطفرة.. اختياران بمميزات مختلفة", "Kemet and Tafra: two choices, each with its own strengths"), "h2", { style: { fontSize: "4xl", lineHeight: "snug" }, mobile: { fontSize: "2xl" } }, { role: "title" }),
        ...(withLink ? [b.link(L("اعرف الفرق بينهم", "See the difference"), `/${DIFFERENCE}`)] : []),
      ], { style: { gap: 16, wrap: true, alignItems: "center", justifyContent: "between", marginBottom: 32 }, mobile: { gap: 4, marginBottom: 16 } }),
      b.box("grid", L("الصورة والنص", "Photo and text"), [
        b.image(photo, L("منتجات كيمت وطفرة من السمنة والزبدة", "Kemet and Tafra ghee and butter"), { style: { width: "100%", aspectRatio: "landscape", objectFit: "cover", radius: 24 }, mobile: { radius: 16 } }),
        b.box("vFlex", L("العلامتان", "Brands"), [card(BRANDS.kemet), card(BRANDS.tafra)], { style: { gap: 20 }, mobile: { gap: 12 } }),
      ], { style: { gap: 40, columns: 2, alignItems: "center" }, tablet: { gap: 24, columns: 1 }, mobile: { gap: 16, columns: 1 } }),
    ],
    { style: { paddingTop: 72, paddingBottom: 72 }, mobile: { paddingTop: 44, paddingBottom: 44 } },
  );
  return wrap(id, root);
}

function videosSection(videos: { url: string; poster: string; title: T }[]): Section {
  const id = "tafra-kemet-videos";
  const b = builder(id);
  const root = b.section(
    L("فيديوهات", "Videos"),
    [
      b.heading(L("شاهد منتجاتنا", "See our products"), "h2", { style: { fontSize: "4xl", lineHeight: "tight", textAlign: "center", marginBottom: 32 }, mobile: { fontSize: "2xl", marginBottom: 16 } }, { role: "title" }),
      b.box("vFlex", L("الصف", "Row"), [b.box("grid", L("الفيديوهات", "Videos"), videos.map((v) => b.node("video", { url: v.url, thumbnail: "custom", poster: v.poster, controls: true }, { title: v.title }, { style: { width: "100%", aspectRatio: "story", radius: 20 }, mobile: { radius: 12 } })), {
        style: { gap: 24, columns: 3, width: "100%", maxWidth: "960px" },
        tablet: { gap: 16, columns: 3 },
        mobile: { gap: 8, columns: 3 },
      })], { style: { alignItems: "center" } }),
    ],
    { style: { paddingTop: 72, paddingBottom: 72 }, mobile: { paddingTop: 44, paddingBottom: 44 } },
  );
  return wrap(id, root);
}

function differenceSection(kemetPhoto: string, tafraPhoto: string): Section {
  const id = "tafra-kemet-difference";
  const b = builder(id);
  const column = (x: (typeof BRANDS)["kemet"], photo: string, close: T, alt: T) =>
    b.box("vFlex", x.name, [
      b.image(photo, alt, { style: { width: "100%", aspectRatio: "landscape", objectFit: "cover", radius: 20 } }),
      b.heading(x.name, "h2", { style: { fontSize: "3xl", fontWeight: "bold", marginTop: 8 } }),
      b.paragraph(x.text, { style: { color: "foreground", fontSize: "lg", lineHeight: "relaxed" }, mobile: { fontSize: "md" } }),
      b.paragraph(close, { style: { color: "primary", fontWeight: "semibold" } }),
      b.button(x.cta, x.href, { style: { radius: 999, marginTop: 8, fontWeight: "bold", paddingStart: 28, paddingEnd: 28 } }),
    ], { style: { gap: 12, alignItems: "start" } });
  const root = b.section(
    L("الفرق", "The difference"),
    [b.box("grid", L("العلامتان", "Brands"), [column(BRANDS.kemet, kemetPhoto, SLIDES[2]!.close, SLIDES[2]!.alt), column(BRANDS.tafra, tafraPhoto, SLIDES[1]!.close, SLIDES[1]!.alt)], { style: { gap: 48, columns: 2, alignItems: "start" }, tablet: { gap: 24, columns: 2 }, mobile: { gap: 40, columns: 1 } })],
    { style: { paddingTop: 40, paddingBottom: 80 }, mobile: { paddingTop: 24, paddingBottom: 48 } },
  );
  return wrap(id, root);
}

const mapNodes = (nodes: Node[], fn: (n: Node) => Node | null): Node[] =>
  nodes.flatMap((n) => {
    const next = fn(n);
    return next ? [{ ...next, children: mapNodes(next.children ?? [], fn) }] : [];
  });
const setText = (n: Node, text: T): Node => ({ ...n, props: { ...n.props, text: text.ar, translations: { en: { text: text.en } } } });
const mapSection = (s: Section, fn: (n: Node) => Node | null): Section => ({ ...s, componentTree: mapNodes(s.componentTree, fn) });

/** Catalog rows, by the start of the product id (checked below against this store's live products). */
const PRODUCT_KEYS = {
  kemet: ["8814302e", "b59542a1", "65616dc3", "e9eaa7ee", "f8744f0b", "7098db37", "4e3e8f7d", "cb6d83e1"],
  tafra: ["ef2f27e3", "eeec2444", "cf2fe791", "1ac5de59"],
  packs: ["3b573bc0", "c0df8161", "f92e3cbd", "ce528695", "d87894e8", "0a36739c", "a7e1abda", "8bc76c54"],
};

async function main() {
  const [store] = await db.select().from(stores).where(and(eq(stores.subdomain, SUBDOMAIN), isNull(stores.deletedAt))).limit(1);
  if (!store) throw new Error("Store not found.");
  const pages = await db.select().from(storePages).where(eq(storePages.storeId, store.id));
  const [ds] = await db.select().from(storeDesignSystems).where(eq(storeDesignSystems.storeId, store.id)).limit(1);
  if (!ds) throw new Error("Design system missing.");
  // The whole jar or box shows on every product card: the packshots are not square, and "cover" cut them.
  const spacing = ds.spacing as { productStage?: object };
  const designSystem = { colors: ds.colors, typography: ds.typography, spacing: { ...spacing, productStage: { ...spacing.productStage, fit: "contain" } }, ...(ds.motion ? { motion: ds.motion } : {}) };
  const page = (slug: string) => {
    const row = pages.find((p) => p.slug === slug);
    if (!row) throw new Error(`Page ${slug} missing.`);
    return { row, sections: ((row.draftContent as { sections?: Section[] }).sections ?? []) as Section[] };
  };
  const home = page("home");
  const about = page("about");
  const difference = page(DIFFERENCE);

  const live = await db.select({ id: products.id }).from(products).where(and(eq(products.storeId, store.id), eq(products.sellerId, store.sellerId), eq(products.status, "active"), isNull(products.deletedAt)));
  const pick = (keys: string[]) =>
    keys.map((k) => {
      const found = live.filter((p) => p.id.startsWith(k));
      if (found.length !== 1) throw new Error(`Product ${k}: ${found.length} matches.`);
      return found[0]!.id;
    });

  const S = store.sellerId;
  const own = (bucketPath: string) => `${SUPA}/storage/v1/object/public/${bucketPath}`;
  const wide = own(`sellers/banners/${S}/1797031201780-1000173779.jpg`);
  const group = own(`sellers/banners/${S}/1797031215689-1000173778.jpg`);
  const clip = (f: string) => own(`products/${S}/2026-12-11/${f}`);
  const tafraPhoto = await upload(S, "slide-tafra.jpg");
  const kemetPhoto = await upload(S, "slide-kemet.jpg");
  const covers = [await upload(S, "video-1.jpg"), await upload(S, "video-2.jpg"), await upload(S, "video-3.jpg")];
  const banners = [wide, tafraPhoto, kemetPhoto];

  const newsletter = home.sections.find((s) => s.id === "tallaby-classic-newsletter-big");
  if (!newsletter) throw new Error("Newsletter section missing.");
  const roomy = (s: Section): Section => ({
    ...s,
    componentTree: s.componentTree.map((n) => ({ ...n, style: { ...n.style, paddingTop: 0, paddingBottom: 72 }, breakpointStyles: { ...n.breakpointStyles, mobile: { ...(n.breakpointStyles?.mobile as object), paddingTop: 0, paddingBottom: 44 } } })),
  });

  const homeContent = {
    sections: [
      heroSection(banners),
      productsSection("tafra-kemet-kemet", L("منتجات كيمت", "Kemet products"), L("سمنة وزبدة من دسم اللبن فقط", "Ghee and butter made with milk fat only"), KEMET, pick(PRODUCT_KEYS.kemet)),
      productsSection("tafra-kemet-tafra", L("منتجات طفرة", "Tafra products"), L("طعم فلاحي بسعر يناسب بيتك", "A farmhouse taste at a price that suits your home"), TAFRA, pick(PRODUCT_KEYS.tafra), "secondary"),
      brandsSection("tafra-kemet-brands", group, true),
      productsSection("tafra-kemet-packs", L("عروض التوفير", "Savings packs"), L("اشترِ كمية أكبر بسعر أقل", "Buy more and pay less"), "/products?sale=1", pick(PRODUCT_KEYS.packs), "secondary"),
      videosSection([
        { url: clip("1796965593141-inbound2450356080015329956.mp4"), poster: covers[0]!, title: L("منتجات كيمت وطفرة", "Kemet and Tafra products") },
        { url: clip("1796965726217-inbound3155226139772274713.mp4"), poster: covers[1]!, title: L("زبدة وسمنة طفرة", "Tafra butter and ghee") },
        { url: clip("1796966198356-inbound8420850230946479073.mp4"), poster: covers[2]!, title: L("الطبخ بسمنة كيمت", "Cooking with Kemet ghee") },
      ]),
      roomy(newsletter),
    ],
  };

  const intro = L(
    "نحن متخصصون في تقديم منتجات الألبان والزبدة والسمنة الفلاحي، من خلال علامتين تجاريتين، كيمت وطفرة، يجمعهما الاهتمام بالجودة والطعم الأصيل، مع اختلاف المميزات لتناسب مختلف الأذواق والاحتياجات.",
    "We specialise in dairy products, butter and farmhouse ghee under two brands, Kemet and Tafra. Both care about quality and authentic taste, each with its own strengths to suit different tastes and needs.",
  );
  const aboutHeader = about.sections.find((s) => s.id === "tallaby-about-header")!;
  const aboutContent = {
    sections: [
      ...about.sections.filter((s) => s.id !== "tafra-kemet-about-brands").map((s) =>
        mapSection(s, (n) => {
          if (n.id === "tallaby-about-header-n9") return setText(n, L("أهلًا بيكم في عالم كيمت وطفرة ❤️", "Welcome to the world of Kemet and Tafra ❤️"));
          if (n.id === "tallaby-about-text-n4") return setText(n, intro);
          return n;
        }),
      ),
      brandsSection("tafra-kemet-about-brands", group, false),
    ],
  };

  const name = L("ما الفرق بين منتجات طفرة وكيمت؟", "What is the difference between Tafra and Kemet products?");
  if (difference.sections.some((s) => !s.id.startsWith("tafra-kemet-"))) throw new Error("The difference page is no longer empty: not touching it.");
  const differenceHeader = JSON.parse(JSON.stringify(aboutHeader).replaceAll("tallaby-about-header", "tafra-kemet-difference-header")) as Section;
  delete differenceHeader.source;
  const differenceContent = {
    sections: [
      mapSection(differenceHeader, (n) => {
        const k = n.id.split("-").pop();
        if (k === "n8") return { ...setText(n, name), style: { ...n.style, fontSize: "display-sm" } };
        if (k === "n7") return setText(n, L("الفرق بين طفرة وكيمت", "Tafra and Kemet"));
        if (k === "n9") return setText(n, L("اختياران بمميزات مختلفة، اختار اللي يناسب بيتك.", "Two choices with different strengths: pick the one that suits your home."));
        return n;
      }),
      differenceSection(kemetPhoto, tafraPhoto),
    ],
  };

  const oldHeader = store.sharedHeader as Section;
  const header = mapSection({ ...oldHeader, props: { ...oldHeader.props, storeName: false, themeToggle: false, logoHeight: 68, logoHeightMobile: 56 } }, (n) =>
    n.id === "tallaby-header-n11" ? { ...n, props: { ...n.props, href: "/products?sale=1" } } : n,
  );
  const oldFooter = store.sharedFooter as Section;
  const footer = mapSection(
    {
      ...oldFooter,
      props: {
        ...oldFooter.props,
        storeName: false,
        logoHeight: 96,
        logoHeightMobile: 72,
        chromeDesign: {
          ...(oldFooter.props.chromeDesign as object),
          about: { show: true, text: L("متخصصون في منتجات الألبان والزبدة والسمنة الفلاحي، من خلال علامتين تجاريتين: كيمت وطفرة.", "Dairy products, butter and farmhouse ghee under two brands: Kemet and Tafra.") },
        },
      },
    },
    (n) => (n.id === "tallaby-footer-n6" ? null : n), // the template's sample line
  );

  for (const [label, content] of Object.entries({ home: homeContent, about: aboutContent, difference: differenceContent, chrome: { sections: [header, footer] } })) {
    const result = validatePageContent(content, { allowedSections: ALLOWED, serverChecks: CODE_SERVER_CHECKS });
    if (!result.success) {
      console.error(label, JSON.stringify(result.issues, null, 1).slice(0, 4000));
      throw new Error("Validation failed.");
    }
    console.log(`${label}: valid, ${content.sections.map((s) => s.id).join(", ")}`);
  }
  if (!apply) return console.log("Dry run: nothing saved.");

  const invalidation = await db.transaction(async (tx) => {
    const must = <R extends { success: boolean }>(label: string, r: R) => {
      if (!r.success) throw new Error(`${label}: ${JSON.stringify(r).slice(0, 600)}`);
      return r as Extract<R, { success: true }>;
    };
    const opts = { allowedSections: ALLOWED };
    must("design system", await saveStoreDesignSystem(S, store.id, designSystem, ds.version, tx));
    must("home", await saveStorePageDraft(S, store.id, home.row.id, homeContent, home.row.draftVersion, opts, tx));
    must("about", await saveStorePageDraft(S, store.id, about.row.id, aboutContent, about.row.draftVersion, opts, tx));
    must("difference", await saveStorePageDraft(S, store.id, difference.row.id, differenceContent, difference.row.draftVersion, opts, tx));
    must("header", await saveStoreChrome(S, store.id, "header", header, store.chromeVersion, opts, tx));
    must("footer", await saveStoreChrome(S, store.id, "footer", footer, store.chromeVersion + 1, opts, tx));
    const set = must("banners", await setStoreHeroBanners(S, store.id, banners, tx));
    const pub = must("publish", await publishStoreSite(S, store.id, S, opts, tx));
    console.log("published", JSON.stringify(pub));
    return set.data.invalidation;
  });

  const res = await fetch(`https://${SUBDOMAIN}.mytallaby.com/api/revalidate`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-revalidate-secret": process.env.REVALIDATE_SECRET ?? "" },
    body: JSON.stringify({ tags: [...new Set([...invalidation.tags, `store:site:${S}:${store.id}`, `seller:subdomain:${SUBDOMAIN}`, `store:catalog:${S}:${store.id}`])], paths: [], from: "backend", ts: Date.now() }),
  });
  console.log("purge", res.status);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
