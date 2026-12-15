/**
 * The page-header category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/page-header.md`): nine tree designs of
 * `designs/page-header/` as presets of the `page-header` kit section. Entry
 * ids are the design ids.
 *
 * Liquid has no page title, so a preset writes a title the seller changes;
 * picking a category (`collection`) gives its real name, photo and product
 * count. No preset types a count: the trees' "24 products" and "6 new this
 * week" were made-up numbers. The promo header is dropped (a discount and a
 * coupon code); its panel is the `panel` layout. Quick links go only to
 * pages every store has.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { pageHeader } from "../../sections/page-header";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

type Pair = [string, string];

const ALL = { title: bi("كل المنتجات", "All products"), line: bi("تصفّح كل منتجات المتجر في مكان واحد.", "Browse every product of the store in one place.") };
const SHOP_CRUMB = { crumb: bi("المتجر", "Shop"), crumb_link: "/products" };

const chip = (label: Pair, link: string, photo?: number): KitBlock => ({
  type: "chip",
  settings: { label: bi(...label), link, ...(photo !== undefined && { image: photoSlot("photo", photo) }) },
});

/** Links every store has. */
const LINKS = (photos: boolean): KitBlock[] => [
  chip(["وصل حديثًا", "New in"], "/products?sort=newest", photos ? 0 : undefined),
  chip(["الأكثر مبيعًا", "Best sellers"], "/products?sort=popularity", photos ? 1 : undefined),
  chip(["كل المنتجات", "All products"], "/products", photos ? 2 : undefined),
];

/** The section's defaults spelled out. */
const BASE: KitSettings = { layout: "plain", tone: "page", show_crumbs: true, show_count: true };

const HEADER_WORDS = ["page header", "page title", "breadcrumb", "عنوان الصفحة", "رأس الصفحة", "مسار"];
const words = (...more: string[]): readonly string[] => [...HEADER_WORDS, ...more];

const entry = (id: string, name: Pair, settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "page-header", kit: "page-header", name: bi(...name), make: () => pageHeader(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const PAGE_HEADER_ENTRIES: readonly LibraryEntry[] = [
  entry("page-header", ["عنوان صفحة كلاسيك", "Classic page header"],
    { title: bi("من نحن", "About us"), line: bi("تعرّف على متجرنا ومنتجاتنا.", "Get to know our store and our products.") },
    [], words("classic", "inner page", "كلاسيك")),
  entry("page-banner", ["بانر القسم", "Category banner"],
    { layout: "panel", ...ALL, ...SHOP_CRUMB, image: photoSlot("photo", 2), image_alt: bi("صورة القسم", "Category photo") },
    [], words("category banner", "collection", "بانر", "قسم")),
  entry("page-image", ["بانر بصورة", "Image banner"],
    { layout: "image", ...ALL, ...SHOP_CRUMB, image: photoSlot("photo", 0), image_alt: bi("صورة القسم", "Category photo") },
    [], words("banner", "image", "photo", "بانر", "صورة")),
  entry("page-subcategories", ["عنوان وروابط سريعة", "Title and quick links"],
    { layout: "chips", ...ALL },
    LINKS(true), words("subcategories", "chips", "links", "أقسام فرعية", "روابط")),
  entry("page-toolbar", ["شريط العنوان والروابط", "Toolbar header"],
    { layout: "toolbar", title: ALL.title },
    LINKS(false), words("toolbar", "filters", "collection", "شريط", "فلترة")),
  entry("page-brand", ["عنوان بلون المتجر", "Brand title"],
    { layout: "brand", tone: "brand", ...ALL },
    [], words("bold", "brand", "products", "بلون المتجر", "منتجات")),
  entry("page-split", ["نص ومنتجات", "Split with products"],
    {
      layout: "split", title: bi("منتجات مختارة", "Picked products"), line: bi("مجموعة مختارة من منتجات المتجر.", "A picked selection of the store's products."),
      button: bi("الأكثر مبيعًا", "Best sellers"), link: "/products?sort=popularity",
    },
    [], words("split", "curated", "editorial", "مجموعة", "مختارة")),
  entry("page-centered", ["في المنتصف مع الأقسام", "Centred"],
    { layout: "centered", ...ALL },
    [], words("centered", "categories", "tabs", "minimal", "أقسام", "في المنتصف")),
  entry("page-count", ["عدد المنتجات في دائرة", "Big count"],
    { layout: "count", ...ALL },
    [], words("count", "collection", "number", "عدد", "قسم")),
];
