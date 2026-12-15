/**
 * The product finder category of the Liquid library (ROADMAP F-146f, mapping
 * in `docs/plans/liquid-library/finder.md`): ten tree designs of
 * `designs/finder/` as presets of `finder` (questions whose answers are
 * links), `compare` (the store's products side by side) and `blog-posts`
 * (buying guides are the store's own posts). Entry ids are the design ids.
 *
 * Nothing filters in place (no script): every answer opens a real page. The
 * presets link to the shop sorted the ways the store's products page knows
 * (`newest`, `price-low`, `price-high`, `rating`, `popularity`), which is true
 * for any store; the seller points answers at their categories. Comparison
 * rows read the products' own price, rating, brand, category and stock; no
 * spec, reason or label is typed about a product. Dropped:
 * `finder-price-bands` (the products page has no price-range filter, so a
 * "600 – 1,500" tile could not open what it says).
 */
import { blogPosts } from "../../sections/blog-posts";
import { compare } from "../../sections/compare";
import { finder } from "../../sections/finder";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

type T = [string, string];
const answer = (title: T, link: string, icon = "sparkle", line?: T, image?: string): KitBlock => ({
  type: "answer",
  settings: { title: bi(...title), line: line ? bi(...line) : bi("", ""), link, icon, ...(image && { image, image_alt: bi(...title) }) },
});
const question = (title: T): KitBlock => ({ type: "question", settings: { title: bi(...title) } });

const NEWEST = answer(["وصل حديثًا", "New in"], "/products?sort=newest", "sparkle", ["أحدث ما أضفناه", "Our latest additions"]);
const LOW = answer(["الأقل سعرًا", "Lowest price"], "/products?sort=price-low", "tag", ["ابدأ بالأقل سعرًا", "Start with the lowest price"]);
const RATED = answer(["الأعلى تقييمًا", "Top rated"], "/products?sort=rating", "star", ["ما قيّمه العملاء أعلى", "What shoppers rated highest"]);
const POPULAR = answer(["الأكثر طلبًا", "Most popular"], "/products?sort=popularity", "flame", ["ما يطلبه العملاء أكثر", "What shoppers order most"]);
const ALL = answer(["كل المنتجات", "All products"], "/products", "box", ["تصفّح المتجر كله", "Browse the whole store"]);

const FINDER_BASE: KitSettings = { layout: "buttons", tone: "page", align: "start", or_label: bi("أم", "or") };
const COMPARE_BASE: KitSettings = { layout: "table", tone: "page", items: { source: "best-sellers", limit: 3 }, button: bi("", ""), link: "/products" };

const ROW = (kind: string, label: T): KitBlock => ({ type: "row", settings: { kind, label: bi(...label) } });
const ROWS: readonly KitBlock[] = [
  ROW("price", ["السعر", "Price"]), ROW("rating", ["التقييم", "Rating"]), ROW("brand", ["الماركة", "Brand"]),
  ROW("category", ["التصنيف", "Category"]), ROW("stock", ["التوفر", "Availability"]),
];

const FINDER_WORDS = ["finder", "help me choose", "guide", "ساعدني أختار", "اختيار", "دليل"];
const words = (...more: string[]): readonly string[] => [...FINDER_WORDS, ...more];
const COMPARE_WORDS = ["compare", "comparison", "versus", "مقارنة", "قارن"];

const ask = (id: string, name: T, settings: KitSettings, blocks: readonly KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "finder", kit: "finder", name: bi(...name), make: () => finder(), settings: { ...FINDER_BASE, ...settings }, blocks: [...blocks], keywords,
});
const side = (id: string, name: T, settings: KitSettings, blocks: readonly KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "finder", kit: "compare", name: bi(...name), make: () => compare(), settings: { ...COMPARE_BASE, ...settings }, blocks: [...blocks], keywords,
});

export const FINDER_ENTRIES: readonly LibraryEntry[] = [
  ask("finder-use", ["ساعدني أختار", "Help me choose"],
    { eyebrow: bi("ساعدني أختار", "Help me choose"), heading: bi("من أين تبدأ؟", "Where would you like to start?"), items: { source: "best-sellers", limit: 4 }, items_heading: bi("الأكثر طلبًا الآن", "Popular right now") },
    [NEWEST, LOW, RATED, POPULAR], words("buttons", "start", "أزرار", "من أين أبدأ")),
  ask("finder-quiz", ["سؤال سريع", "Quick question"],
    { layout: "quiz", align: "center", eyebrow: bi("سؤال سريع", "Quick question") },
    [question(["ماذا تبحث عنه اليوم؟", "What are you looking for today?"]), NEWEST, LOW, RATED, ALL], words("quiz", "question", "سؤال", "اختبار")),
  ask("finder-sentence", ["جمل جاهزة", "Ready-made searches"],
    { layout: "sentences", eyebrow: bi("ساعدني أختار", "Help me choose"), heading: bi("ماذا تريد أن ترى أولًا؟", "What would you like to see first?") },
    [
      answer(["أريد أحدث المنتجات", "Show me the newest"], "/products?sort=newest"),
      answer(["أريد الأقل سعرًا أولًا", "Show me the lowest prices first"], "/products?sort=price-low"),
      answer(["أريد الأعلى تقييمًا", "Show me the top rated"], "/products?sort=rating"),
      answer(["أريد الأكثر طلبًا", "Show me the most popular"], "/products?sort=popularity"),
    ],
    words("sentences", "searches", "جمل", "بحث جاهز")),
  ask("finder-this-or-that", ["هذا أم ذاك", "This or that"],
    { layout: "pair", align: "center", heading: bi("أيهما تفضّل؟", "Which one do you prefer?") },
    [
      answer(["وصل حديثًا", "New in"], "/products?sort=newest", "sparkle", ["أحدث ما أضفناه", "Our latest additions"], "stock:photo:0"),
      answer(["الأكثر طلبًا", "Most popular"], "/products?sort=popularity", "flame", ["ما يطلبه العملاء أكثر", "What shoppers order most"], "stock:photo:1"),
    ],
    words("this or that", "two choices", "هذا أم ذاك", "اختيارين")),
  ask("finder-features", ["روابط بجانب المنتجات", "Links beside products"],
    { layout: "rows", eyebrow: bi("ساعدني أختار", "Help me choose"), heading: bi("ما يهمك أكثر؟", "What matters most to you?"), items: { source: "best-sellers", limit: 4 }, items_heading: bi("منتجات يطلبها العملاء", "Products shoppers order") },
    [LOW, RATED, NEWEST, ALL], words("features", "matters", "ما يهمك", "مزايا")),
  ask("finder-budget", ["على قد الميزانية", "Budget first"],
    {
      layout: "panel", eyebrow: bi("ميزانيتك", "Your budget"), heading: bi("ابدأ بالأقل سعرًا", "Start with the lowest price"),
      line: bi("رتّب المنتجات حسب السعر واختر ما يناسبك.", "Sort the products by price and pick what suits you."),
      items: { source: "all", limit: 4, sort: "price-asc" },
    },
    [answer(["الأقل سعرًا أولًا", "Lowest price first"], "/products?sort=price-low", "tag"), answer(["الأعلى سعرًا أولًا", "Highest price first"], "/products?sort=price-high", "tag")],
    words("budget", "cheap", "affordable", "ميزانية", "الأرخص")),
  side("finder-matrix", ["جدول المقارنة", "Comparison table"],
    { heading: bi("قارن بين المنتجات", "Compare products"), button: bi("كل المنتجات", "All products") },
    ROWS, [...COMPARE_WORDS, "table", "specs", "جدول", "مواصفات"]),
  side("finder-versus", ["منتج أمام منتج", "Head to head"],
    { layout: "versus", items: { source: "best-sellers", limit: 2 }, heading: bi("أيهما يناسبك؟", "Which one suits you?"), vs_label: bi("أم", "vs") },
    ROWS, [...COMPARE_WORDS, "head to head", "vs", "منتج أمام منتج"]),
  side("finder-pick", ["اختيارنا", "Our pick"],
    { layout: "pick", items: { source: "featured", limit: 3 }, heading: bi("إن كنت ستشتري منتجًا واحدًا", "If you buy just one") },
    ROWS.slice(0, 3), ["our pick", "recommended", "اختيارنا", "ننصح به", "ترشيح"]),
  {
    id: "finder-guides", category: "finder", kit: "blog-posts", name: bi("أدلة الشراء", "Buying guides"), make: () => blogPosts(),
    settings: {
      layout: "lead", columns: 3, tone: "page", align: "start", show_date: true, show_excerpt: true, posts: { source: "newest", limit: 4 },
      eyebrow: bi("أدلة الشراء", "Buying guides"), heading: bi("قبل أن تشتري", "Before you buy"), button: bi("كل المقالات", "All articles"), link: "/blog",
    },
    keywords: ["buying guides", "before you buy", "أدلة الشراء", "قبل أن تشتري"],
  },
];
