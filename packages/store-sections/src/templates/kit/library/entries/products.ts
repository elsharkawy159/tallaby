/**
 * The products category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/products.md`): the 20 tree designs of
 * `designs/products/` as presets of three kit sections (`products-grid`,
 * which is also the rail, `products-feature` and `products-showcase`). Entry
 * ids are the design ids, so the AI, the docs and "Switch look" keep their
 * names.
 *
 * Every product fact is the product's own (name, photo, price, old price,
 * discount, rating); nothing is typed. Copy follows the `template-copywriter`
 * rules: true for any store, no prices, currencies, counts or promised
 * services (the trees' "Gifts under EGP 1,000" and "Offers" links are gone).
 * Quick links open sorted product pages, never a sale page. Photos are slots
 * (`stock:photo:n`), resolved for the store's industry on insert.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import type { KitBlock } from "../../compose";
import { productsFeature } from "../../sections/products-feature";
import { productsGrid } from "../../sections/products-grid";
import { productsShowcase } from "../../sections/products-showcase";
import { bi } from "../../snippets/i18n";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
const ALL = "/products";
const NEWEST = "/products?sort=newest";
const POPULAR = "/products?sort=popularity";
const RATED = "/products?sort=rating";

/** Words every products entry shares, Arabic (formal and everyday) and English. */
const PRODUCT_WORDS = ["products", "product list", "shop", "منتجات", "المنتجات", "تسوق"];
const words = (...more: string[]): readonly string[] => [...PRODUCT_WORDS, ...more];

const link = (label: [string, string], url: string): KitBlock => ({ type: "link", settings: { label: bi(...label), url } });
const SORT_LINKS = (first: "newest" | "popular"): KitBlock[] => {
  const newest = link(["وصل حديثًا", "New in"], NEWEST);
  const popular = link(["الأكثر مبيعًا", "Best sellers"], POPULAR);
  return [...(first === "newest" ? [newest, popular] : [popular, newest]), link(["الأعلى تقييمًا", "Top rated"], RATED)];
};

const list = (source: string, limit: number, extra: Record<string, unknown> = {}) => ({ source, limit, ...extra });

export const PRODUCT_ENTRIES: readonly LibraryEntry[] = [
  // Grid and rail: a heading over one list of cards.
  {
    id: "products-classic", category: "products", kit: "products-grid",
    name: bi("منتجات كلاسيك", "Classic product grid"),
    make: () => productsGrid(),
    settings: {
      layout: "grid-rail", columns: 4, card_style: "framed", photo_ratio: "stage", show_sale: true, all_position: "head",
      eyebrow: bi("جديدنا", "Just in"), heading: bi("وصل حديثًا", "New arrivals"),
      button: bi("عرض الكل", "View all"), link: NEWEST, items: list("newest", 8),
    },
    keywords: words("grid", "classic", "new", "new arrivals", "شبكة", "كلاسيك", "جديد", "وصل حديثا"),
  },
  {
    id: "products-grid", category: "products", kit: "products-grid",
    name: bi("شبكة نظيفة", "Clean grid"),
    make: () => productsGrid(),
    settings: {
      layout: "grid", columns: 4, card_style: "plain", photo_ratio: "square", show_sale: true,
      heading: bi("وصل حديثًا", "Just landed"), line: bi("أحدث المنتجات في المتجر.", "The newest products in the store."),
      button: bi("عرض الكل", "View all"), link: NEWEST, items: list("newest", 8),
    },
    keywords: words("grid", "minimal", "clean", "شبكة", "بسيط", "مربعات"),
  },
  {
    id: "products-rail", category: "products", kit: "products-grid",
    name: bi("الأكثر مبيعًا", "Best-seller rail"),
    make: () => productsGrid(),
    settings: {
      layout: "grid-rail", columns: 4, tone: "shelf", card_style: "plain", photo_ratio: "portrait", show_sale: true,
      eyebrow: bi("المفضلة لدى العملاء", "Loved by customers"), heading: bi("الأكثر مبيعًا", "Best sellers"),
      button: bi("عرض الكل", "View all"), link: POPULAR, items: list("best-sellers", 8),
    },
    keywords: words("best sellers", "rail", "portrait", "slider", "الأكثر مبيعا", "شريط", "سلايدر"),
  },
  {
    id: "products-centered-row", category: "products", kit: "products-grid",
    name: bi("صف منتجات في المنتصف", "Centred row"),
    make: () => productsGrid(),
    settings: {
      layout: "grid", columns: 6, align: "center", card_style: "centered", show_sale: true,
      eyebrow: bi("اختيار العملاء", "Customers' picks"), heading: bi("الأكثر مبيعًا", "Most popular products"),
      line: bi("القطع الأكثر طلبًا في المتجر.", "The most-ordered pieces in the store."),
      button: bi("عرض الكل", "View all"), link: POPULAR, items: list("best-sellers", 6),
    },
    keywords: words("best sellers", "row", "popular", "centred", "الأكثر مبيعا", "صف", "في النص"),
  },
  {
    id: "products-carousel", category: "products", kit: "products-grid",
    name: bi("شريط منتجات", "Product carousel"),
    make: () => productsGrid(),
    settings: {
      layout: "grid-rail", columns: 4, card_style: "plain", photo_ratio: "portrait", show_sale: true,
      heading: bi("الأكثر مبيعًا", "Best sellers"), button: bi("عرض الكل", "View all"), link: POPULAR, items: list("best-sellers", 4),
    },
    keywords: words("carousel", "rail", "best sellers", "swipe", "شريط", "الأكثر مبيعا", "سلايدر", "سحب"),
  },
  {
    id: "products-boxed", category: "products", kit: "products-grid",
    name: bi("بطاقات منتجات", "Boxed cards"),
    make: () => productsGrid(),
    settings: {
      layout: "grid-rail", columns: 4, tone: "shelf", card_style: "framed", photo_ratio: "square", show_sale: true, show_rating: true, wishlist: true,
      heading: bi("أساسيات كل يوم", "Everyday essentials"), button: bi("عرض الكل", "View all"), link: POPULAR, items: list("best-sellers", 8),
    },
    keywords: words("cards", "boxed", "rating", "wishlist", "كروت", "بطاقات", "تقييم", "مفضلة"),
  },
  {
    id: "products-minimal", category: "products", kit: "products-grid",
    name: bi("منتجات بسيطة", "Minimal grid"),
    make: () => productsGrid(),
    settings: {
      layout: "grid", columns: 5, align: "center", card_style: "centered", show_sale: true,
      links: "blocks", links_style: "underline", all_position: "foot",
      heading: bi("الأكثر طلبًا", "Top picks"), button: bi("عرض الكل", "View all"), link: ALL, items: list("best-sellers", 10),
    },
    blocks: SORT_LINKS("popular"),
    keywords: words("minimal", "packshot", "grid", "links", "بسيط", "شبكة", "روابط"),
  },
  {
    id: "products-shelf", category: "products", kit: "products-grid",
    name: bi("تسوّق حسب اختيارك", "Shop your way"),
    make: () => productsGrid(),
    settings: {
      layout: "grid", columns: 3, align: "center", card_style: "framed", photo_ratio: "portrait", show_sale: true,
      links: "blocks", links_style: "pills", all_position: "foot",
      eyebrow: bi("رف المنتجات", "Product shelf"), heading: bi("تسوّق حسب اختيارك", "Shop your way"),
      button: bi("كل المنتجات", "View all products"), link: ALL, items: list("newest", 6),
    },
    blocks: SORT_LINKS("newest"),
    keywords: words("shelf", "pills", "links", "tall cards", "رف", "أزرار", "روابط"),
  },
  {
    id: "products-tabbed", category: "products", kit: "products-grid",
    name: bi("شبكة بروابط", "Grid with links"),
    make: () => productsGrid(),
    settings: {
      layout: "grid", columns: 4, card_style: "framed", show_sale: true, links: "blocks", links_style: "chips",
      eyebrow: bi("المتجر", "Shop"), heading: bi("منتجاتنا", "Our products"),
      button: bi("عرض الكل", "View all"), link: ALL, items: list("newest", 8),
    },
    blocks: SORT_LINKS("newest"),
    keywords: words("tabs", "grid", "chips", "links", "تبويبات", "شبكة", "روابط"),
  },
  {
    id: "products-tabs-grid", category: "products", kit: "products-grid",
    name: bi("شبكة بروابط في المنتصف", "Grid with centred links"),
    make: () => productsGrid(),
    settings: {
      layout: "grid", columns: 4, align: "center", card_style: "plain", show_sale: true, links: "blocks", links_style: "chips", all_position: "foot",
      heading: bi("وصل حديثًا", "New arrivals"), button: bi("عرض الكل", "View all"), link: NEWEST, items: list("newest", 8),
    },
    blocks: SORT_LINKS("newest"),
    keywords: words("grid", "tabs", "chips", "new arrivals", "شبكة", "تبويبات", "وصل حديثا"),
  },
  {
    id: "products-category-tabs", category: "products", kit: "products-grid",
    name: bi("منتجات وروابط الأقسام", "Grid with category links"),
    make: () => productsGrid(),
    settings: {
      layout: "grid", columns: 5, align: "center", card_style: "centered", show_sale: true, links: "categories", links_style: "underline",
      eyebrow: bi("مختارات المتجر", "Store picks"), heading: bi("وصل حديثًا", "New arrivals"),
      line: bi("أحدث القطع التي وصلت إلى المتجر.", "The newest pieces in the store."),
      categories: { source: "top", limit: 3 }, items: list("newest", 10),
    },
    keywords: words("tabs", "categories", "new arrivals", "grid", "أقسام", "تبويبات", "وصل حديثا"),
  },
  {
    id: "products-category-carousel", category: "products", kit: "products-grid",
    name: bi("منتجات قسم", "Category carousel"),
    make: () => productsGrid(),
    settings: {
      layout: "rail", columns: 4, card_style: "plain", photo_ratio: "square", show_sale: true, wishlist: true, title_from: "category",
      button: bi("عرض الكل", "View all"),
      categories: { source: "all", limit: 1 }, items: list("category", 8, { category_index: 1 }),
    },
    keywords: words("category", "carousel", "rail", "collection", "swipe", "قسم", "شريط", "سلايدر", "سحب"),
  },
  // One product large.
  {
    id: "products-feature", category: "products", kit: "products-feature",
    name: bi("منتج مميز وأربعة", "Feature and four"),
    make: () => productsFeature(),
    settings: {
      layout: "feature", card_style: "plain", show_sale: true,
      heading: bi("اختيارنا لك", "Picked for you"), kicker: bi("اختيار الأسبوع", "Pick of the week"),
      featured: list("featured", 1), items: list("newest", 4),
    },
    keywords: words("featured", "spotlight", "big product", "منتج مميز", "منتج كبير"),
  },
  {
    id: "products-bento", category: "products", kit: "products-feature",
    name: bi("منتجات في مربعات", "Product bento"),
    make: () => productsFeature(),
    settings: {
      layout: "bento", card_style: "shelf", show_sale: true,
      eyebrow: bi("الأكثر طلبًا", "Most wanted"), heading: bi("منتجات يكثر الطلب عليها", "Most requested products"),
      button: bi("عرض الكل", "View all"), link: POPULAR,
      featured: list("best-sellers", 1), items: list("best-sellers", 4, { offset: 1 }),
    },
    keywords: words("bento", "best sellers", "tiles", "بينتو", "مربعات", "الأكثر طلبا"),
  },
  {
    id: "products-deal", category: "products", kit: "products-feature",
    name: bi("عرض اليوم", "Deal of the day"),
    make: () => productsFeature(),
    settings: {
      layout: "deal", tone: "shelf", show_rating: true, heading: bi("", ""),
      eyebrow: bi("عرض اليوم", "Deal of the day"), featured: list("discounted", 1),
    },
    keywords: words("deal", "deal of the day", "sale", "countdown", "عرض اليوم", "خصم", "عداد", "تخفيض"),
  },
  // A panel beside the products.
  {
    id: "products-panel-rail", category: "products", kit: "products-showcase",
    name: bi("لوحة ومنتجات", "Panel with products"),
    make: () => productsShowcase(),
    settings: {
      panel: "brand", panel_side: "start", panel_width: "quarter", list_style: "cards", columns: 3, card_style: "framed", show_sale: true,
      eyebrow: bi("مختارات", "Picks"), heading: bi("اخترناها لك", "Picked for you"),
      line: bi("منتجات مختارة من المتجر.", "Products picked from the store."),
      button: bi("عرض الكل", "View all"), link: ALL, items: list("featured", 3),
    },
    keywords: words("panel", "brand colour", "curated", "picks", "لوحة", "لون المتجر", "مختارات"),
  },
  {
    id: "products-spotlight", category: "products", kit: "products-showcase",
    name: bi("مجموعة مميزة", "Collection spotlight"),
    make: () => productsShowcase(),
    settings: {
      panel: "photo", panel_side: "start", panel_width: "third", list_style: "cards", columns: 3, rail_phone: true,
      card_style: "plain", photo_ratio: "portrait", show_sale: true, wishlist: true,
      eyebrow: bi("مجموعة", "Collection"), heading: bi("مجموعة الموسم", "The season's edit"),
      line: bi("قطع مختارة بعناية، بخامات جيدة وتفاصيل واضحة.", "Hand-picked pieces in good materials, with clear details."),
      button: bi("تسوّق المجموعة", "Shop the collection"), link: NEWEST,
      image: photo(2), image_alt: bi("صورة المجموعة", "A photo of the collection"),
      row_title: bi("من المجموعة", "From the collection"), items: list("newest", 3),
    },
    keywords: words("collection", "spotlight", "editorial", "banner", "photo", "مجموعة", "مميزة", "بانر", "صورة"),
  },
  {
    id: "products-campaign", category: "products", kit: "products-showcase",
    name: bi("حملة مع منتجات", "Campaign with products"),
    make: () => productsShowcase(),
    settings: {
      panel: "photo", panel_side: "start", panel_width: "wide", list_style: "rows", columns: 1,
      eyebrow: bi("الخط الجديد", "The new line"), heading: bi("اخترناها لك بعناية", "Chosen with care"),
      line: bi("قطع جديدة من خطنا الجديد، مصنوعة لتدوم.", "New pieces from our latest line, made to last."),
      button: bi("تسوّق المجموعة", "Shop the line"), link: POPULAR,
      image: photo(3), image_alt: bi("صورة الحملة", "Campaign photo"), items: list("best-sellers", 4),
    },
    keywords: words("campaign", "launch", "editorial", "list", "rows", "حملة", "إطلاق", "قائمة", "صفوف"),
  },
  {
    id: "products-list", category: "products", kit: "products-showcase",
    name: bi("قائمة مدمجة", "Compact list"),
    make: () => productsShowcase(),
    settings: {
      panel: "plain", panel_side: "start", panel_width: "third", list_style: "rows", columns: 2,
      eyebrow: bi("الكتالوج", "Catalogue"), heading: bi("كل المنتجات", "All products"),
      line: bi("كل ما تحتاجه في مكان واحد.", "Everything you need in one place."),
      button: bi("عرض الكل", "View all"), link: ALL, items: list("newest", 10),
    },
    keywords: words("list", "compact", "catalogue", "rows", "قائمة", "كتالوج", "صفوف"),
  },
  {
    id: "products-rows", category: "products", kit: "products-showcase",
    name: bi("صفوف مدمجة", "Compact rows"),
    make: () => productsShowcase(),
    settings: {
      panel: "none", list_style: "rows", columns: 2,
      heading: bi("منتجات مختارة", "Picked products"), button: bi("عرض الكل", "View all"), link: ALL, items: list("all", 8),
    },
    keywords: words("rows", "compact", "list", "صفوف", "قائمة", "مدمجة"),
  },
];
