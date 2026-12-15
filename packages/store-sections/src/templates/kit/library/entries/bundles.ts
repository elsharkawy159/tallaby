/**
 * The bundles category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/bundles.md`): nine tree designs of
 * `designs/bundles/` as presets of two kit sections, `bundle` (one bundle)
 * and `bundle-sets` (several). Entry ids are the design ids.
 *
 * Every product, price and old price is the store's own: the pieces are a
 * product list, the bundle is the seller's own bundle product (F-07f) when
 * they pick one, and a saving is worked out from that product's old price,
 * never typed. With no bundle product the card shows what the pieces add up
 * to, and each piece has its own add-to-cart button. Presets type no price,
 * saving or offer. Dropped: `bundle-quantity` (typed tier savings; a store's
 * real quantity offers show on its product page) and `bundle-gifts` (photo
 * link tiles: the categories and promotions entries already cover them).
 */
import { bundle } from "../../sections/bundle";
import { bundleSets } from "../../sections/bundle-sets";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

const pieces = (limit: number, offset = 0) => ({ source: "newest", limit, ...(offset && { offset }) });

const ONE_BASE: KitSettings = { layout: "plus", tone: "page", items: pieces(3) };
const SETS_BASE: KitSettings = { layout: "rows", tone: "page", button_all: bi("", ""), link: "/products" };

type Set = { title: [string, string]; line?: [string, string]; items: Record<string, unknown> };
const set = (s: Set): KitBlock => ({ type: "set", settings: { title: bi(...s.title), line: s.line ? bi(...s.line) : bi("", ""), items: s.items } });

const SETS: readonly KitBlock[] = [
  set({ title: ["طقم البداية", "Starter set"], items: pieces(3) }),
  set({ title: ["طقم الهدية", "Gift set"], items: pieces(3, 3) }),
  set({ title: ["الطقم الكامل", "Full set"], items: { source: "best-sellers", limit: 4 } }),
];

const GROUPS: readonly KitBlock[] = [
  set({ title: ["القطعة الأساسية", "The main piece"], items: pieces(2) }),
  set({ title: ["الإضافة", "The add-on"], items: pieces(2, 2) }),
  set({ title: ["اللمسة الأخيرة", "The finishing touch"], items: pieces(2, 4) }),
];

const BUNDLE_WORDS = ["bundle", "bundles", "kit", "set", "باقة", "باقات", "طقم", "أطقم"];
const words = (...more: string[]): readonly string[] => [...BUNDLE_WORDS, ...more];

const one = (id: string, name: [string, string], settings: KitSettings, keywords: readonly string[]): LibraryEntry => ({
  id, category: "bundles", kit: "bundle", name: bi(...name), make: () => bundle(), settings: { ...ONE_BASE, ...settings }, keywords,
});
const many = (id: string, name: [string, string], settings: KitSettings, blocks: readonly KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "bundles", kit: "bundle-sets", name: bi(...name), make: () => bundleSets(), settings: { ...SETS_BASE, ...settings }, blocks: [...blocks], keywords,
});

export const BUNDLE_ENTRIES: readonly LibraryEntry[] = [
  one("bundle-plus", ["زائد ويساوي", "Plus row"],
    { eyebrow: bi("باقة", "Bundle"), heading: bi("اشترها معًا", "Get them together") },
    words("plus", "together", "زائد", "معًا")),
  one("bundle-poster", ["بوستر الباقة", "Bundle poster"],
    { layout: "poster", items: pieces(3), eyebrow: bi("باقة", "Bundle"), heading: bi("كل ما تحتاجه في باقة واحدة", "Everything you need in one bundle") },
    words("poster", "بوستر", "محتويات الباقة")),
  one("bundle-box", ["محتويات العلبة", "In the box"],
    { layout: "box", items: pieces(4), eyebrow: bi("علبة الهدية", "Gift box"), heading: bi("ماذا في العلبة؟", "What's in the box?"), tone: "page" },
    words("box", "gift box", "علبة", "علبة هدية")),
  one("bundle-price-drop", ["شريط الباقة", "Bundle band"],
    { layout: "band", items: pieces(3), eyebrow: bi("قطع تُشترى معًا", "Pieces that go together"), link_text: bi("تسوّق القطع", "Shop the pieces"), link: "/products" },
    words("dark band", "شريط الباقة", "سعر الباقة")),
  one("bundle-together", ["تُشترى معًا", "Bought together"],
    { layout: "together", items: pieces(3), heading: bi("تُشترى معًا عادةً", "Often bought together") },
    words("bought together", "frequently", "cross-sell", "تشترى معا", "مع بعض")),
  many("bundle-list", ["قائمة الباقات", "Bundle list"],
    { heading: bi("كل الباقات", "All bundles") },
    SETS, words("list", "rows", "قائمة", "جدول الباقات")),
  many("bundle-rail", ["كروت الباقات", "Bundle cards"],
    { layout: "cards", eyebrow: bi("باقات", "Bundles"), heading: bi("باقات جاهزة", "Ready bundles"), button_all: bi("كل المنتجات", "All products") },
    SETS, words("cards", "rail", "كروت", "شريط الباقات")),
  many("bundle-tabs", ["أسماء الباقات", "Bundle tabs"],
    { layout: "tabs", eyebrow: bi("باقات جاهزة", "Ready bundles"), heading: bi("باقة لكل يوم", "A bundle for every day") },
    SETS.slice(0, 2), words("tabs", "chips", "تابات", "أسماء الباقات")),
  many("bundle-builder", ["اعمل طقمك", "Build your set"],
    {
      layout: "groups", eyebrow: bi("اعمل طقمك", "Build your set"), heading: bi("اختر قطعة من كل مجموعة", "Pick a piece from each group"),
      card_heading: bi("طقمك", "Your set"), card_line: bi("أضف قطعة من كل مجموعة إلى السلة، ثم أكمل طلبك.", "Add a piece from each group to your cart, then complete your order."),
    },
    GROUPS, words("builder", "build", "groups", "اعمل طقمك", "مجموعات")),
];
