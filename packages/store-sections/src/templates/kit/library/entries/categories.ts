/**
 * The categories category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/categories.md`): the 17 tree designs of
 * `designs/categories/` as presets of two kit sections (`collection-grid`,
 * which is also the rail, and `collection-list`). Entry ids are the design
 * ids, so the AI, the docs and "Switch look" keep their names.
 *
 * Every entry lists the store's own categories (names, photos, links and
 * product counts); nothing is typed. The trees' typed names and their
 * "Most wanted" and "New" badges are gone. Copy follows the
 * `template-copywriter` rules: true for any store.
 */
import { collectionGrid } from "../../sections/collection-grid";
import { collectionList } from "../../sections/collection-list";
import { bi } from "../../snippets/i18n";
import { KIT_KEYWORDS } from "../keywords";
import type { LibraryEntry } from "../types";

const ALL = "/products";
const GRID_WORDS = KIT_KEYWORDS["collection-grid"];
const RAIL_WORDS = KIT_KEYWORDS["collection-rail"];
const words = (base: readonly string[], ...more: string[]): readonly string[] => [...base, ...more];

const all = (limit: number) => ({ source: "all", limit });
const SHOP_NOW = bi("تسوّق الآن", "Shop now");
const ALL_CATEGORIES = bi("كل الأقسام", "All categories");

const grid = (id: string, name: [string, string], settings: Record<string, unknown>, keywords: readonly string[]): LibraryEntry => ({
  id, category: "categories", kit: "collection-grid", name: bi(...name), make: () => collectionGrid(), settings: { link: ALL, ...settings }, keywords,
});
const list = (id: string, name: [string, string], settings: Record<string, unknown>, keywords: readonly string[]): LibraryEntry => ({
  id, category: "categories", kit: "collection-list", name: bi(...name), make: () => collectionList(), settings: { link: ALL, ...settings }, keywords,
});

export const CATEGORY_ENTRIES: readonly LibraryEntry[] = [
  // Circles
  grid("categories-circles", ["دوائر الأقسام", "Category circles"], { layout: "rail", shape: "ring", categories: all(6) }, words(RAIL_WORDS, "ring")),
  grid("categories-classic", ["أقسام كلاسيك", "Classic categories"], { layout: "grid", columns: 6, shape: "ring", categories: all(6) }, words(RAIL_WORDS, "classic", "كلاسيك")),
  grid(
    "categories-counts", ["دوائر بعدد المنتجات", "Circles with counts"],
    { layout: "grid", columns: 6, shape: "circle", align: "center", show_count: true, heading: bi("", ""), button: bi("", ""), categories: all(6) },
    words(RAIL_WORDS, "count", "product count", "عدد", "عدد المنتجات"),
  ),
  grid(
    "categories-stories", ["دوائر ستوري", "Story rings"],
    { layout: "rail", shape: "ring", heading: bi("الأقسام", "Categories"), button: bi("الكل", "All"), categories: all(8) },
    words(RAIL_WORDS, "stories", "story", "ستوري", "استوري"),
  ),
  // Grids of photo tiles
  grid(
    "categories-tiles", ["شبكة صور", "Tile grid"],
    { layout: "grid", columns: 4, shape: "square", label: "row", line: bi("اختر القسم الذي يناسبك.", "Pick the shelf that suits you."), button: ALL_CATEGORIES, categories: all(4) },
    words(GRID_WORDS, "arrow", "square", "مربعة"),
  ),
  grid(
    "categories-showcase", ["بطاقات طويلة", "Showcase tiles"],
    { layout: "grid", columns: 4, shape: "portrait", label: "fade", button: ALL_CATEGORIES, categories: all(4) },
    words(GRID_WORDS, "tall", "premium", "showcase", "طويلة", "فخم"),
  ),
  grid(
    "categories-photo-tiles", ["صور بعدد المنتجات", "Photo tiles"],
    { layout: "grid", columns: 4, shape: "portrait", label: "fade", show_count: true, categories: all(4) },
    words(GRID_WORDS, "photos", "count", "صور", "عدد المنتجات"),
  ),
  grid(
    "categories-captioned", ["صور وتحتها الاسم والعدد", "Captioned collections"],
    { layout: "grid-rail", columns: 5, shape: "portrait", label: "row", show_count: true, categories: all(5) },
    words(GRID_WORDS, "caption", "count", "swipe", "عدد المنتجات"),
  ),
  grid(
    "categories-chips", ["كروت الأقسام", "Category cards"],
    { layout: "grid-rail", columns: 4, shape: "landscape", label: "card", align: "center", show_count: true, categories: all(8) },
    words(GRID_WORDS, "cards", "كروت", "كارت"),
  ),
  grid(
    "categories-portrait-labels", ["صور طولية وتسوّق الآن", "Portrait collections"],
    { layout: "grid-rail", columns: 4, shape: "portrait", align: "center", heading: bi("المجموعات", "Collections"), cta: SHOP_NOW, categories: all(4) },
    words(GRID_WORDS, "fashion", "portrait", "shop now", "مجموعات", "موضة", "تسوق الآن"),
  ),
  grid(
    "categories-rail", ["عنوان على الجنب وصور مرقّمة", "Side-title rail"],
    {
      layout: "grid", columns: 3, head: "start", shape: "portrait", label: "on", numbers: true,
      eyebrow: bi("اكتشف", "Discover"), line: bi("كل قسم فيه ما يناسبك.", "Something for you on every shelf."), categories: all(3),
    },
    words(GRID_WORDS, "numbers", "side title", "أرقام", "مرقمة"),
  ),
  grid(
    "categories-bento", ["أول قسم كبير", "Bento"],
    { layout: "bento", columns: 4, shape: "square", label: "on", categories: all(5) },
    words(GRID_WORDS, "bento", "featured", "large", "بينتو", "كبير"),
  ),
  grid(
    "categories-panels", ["لوحات الأقسام", "Collection panels"],
    { layout: "panels", heading: bi("", ""), button: bi("", ""), cta: SHOP_NOW, categories: all(4) },
    words(GRID_WORDS, "panels", "banners", "لوحات", "بانرات"),
  ),
  // Lists
  list(
    "categories-index", ["فهرس نصي", "Index list"],
    { style: "index", lead: "photo", show_count: false, eyebrow: bi("الفهرس", "Index"), heading: bi("كل الأقسام", "Every aisle"), button: bi("", ""), categories: all(6) },
    words(GRID_WORDS, "index", "list", "numbers", "فهرس", "قائمة"),
  ),
  list(
    "categories-big-type", ["أسماء كبيرة", "Big type list"],
    { style: "big", show_count: true, categories: all(6) },
    words(GRID_WORDS, "big type", "large names", "list", "خط كبير", "قائمة"),
  ),
  list(
    "categories-ruled", ["قائمة بخطوط", "Ruled list"],
    { style: "rows", columns: 3, show_count: true, categories: all(6) },
    words(GRID_WORDS, "list", "ruled", "قائمة", "خطوط"),
  ),
  list(
    "categories-feature-list", ["قسم مميز وقائمة", "Feature and list"],
    { style: "rows", columns: 1, lead: "tile", show_count: true, categories: all(7) },
    words(GRID_WORDS, "featured", "list", "مميز", "قائمة"),
  ),
];
