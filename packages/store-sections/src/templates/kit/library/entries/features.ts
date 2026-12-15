/**
 * The features category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/features.md`): ten tree designs of
 * `designs/features/` as presets of the `features` kit section, plus the
 * kit's `promises` and `steps` sections (moved here from `seed.ts`). Entry
 * ids are the design ids.
 *
 * Copy follows `template-copywriter`: the points are about the products and
 * the shopping, true for any store (clear details and prices, ordering from a
 * phone, contact), never a service the seller may not give (delivery times,
 * cash on delivery, returns, wrapping). The tree's comparison table is
 * dropped (it claimed what "other shops" don't do).
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { features } from "../../sections/features";
import { promises } from "../../sections/promises";
import { steps } from "../../sections/steps";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import { KIT_KEYWORDS } from "../keywords";
import type { LibraryEntry } from "../types";

type Point = { icon: string; title: [string, string]; line: [string, string] };

/** The four store points every look shares. */
const POINTS: readonly Point[] = [
  { icon: "ruler", title: ["تفاصيل واضحة", "Clear details"], line: ["صور ومواصفات ومقاسات لكل منتج.", "Photos, specs and sizes for every product."] },
  { icon: "tag", title: ["أسعار واضحة", "Clear prices"], line: ["السعر ظاهر على كل منتج.", "The price is shown on every product."] },
  { icon: "phone", title: ["طلب سهل", "Easy ordering"], line: ["اطلب من هاتفك في خطوات قليلة.", "Order from your phone in a few steps."] },
  { icon: "chat", title: ["تواصل معنا", "Contact us"], line: ["لأي سؤال عن طلب أو منتج.", "With any question about an order or a product."] },
];

/** About one product (orbit): what the seller says about it. */
const PRODUCT_POINTS: readonly Point[] = [
  { icon: "leaf", title: ["خامة مختارة", "Chosen materials"], line: ["مختارة للاستخدام اليومي.", "Chosen for everyday use."] },
  { icon: "sparkle", title: ["سهل الاستخدام", "Easy to use"], line: ["عملي وسهل الحمل.", "Handy and easy to carry."] },
  { icon: "ruler", title: ["مواصفات كاملة", "Full specs"], line: ["كل التفاصيل في صفحة المنتج.", "Every detail on the product page."] },
  { icon: "gift", title: ["مناسب للإهداء", "Good to give"], line: ["اختيار مناسب كهدية.", "A thoughtful pick to give."] },
];

/** The checklist beside the photo: titles only. */
const CHECKLIST: readonly [string, string][] = [
  ["صور واضحة لكل منتج", "Clear photos of every product"],
  ["مواصفات ومقاسات مفصّلة", "Detailed specs and sizes"],
  ["أسعار واضحة على كل منتج", "Clear prices on every product"],
  ["تواصل معنا لأي سؤال", "Contact us with any question"],
];

/** How to order: true for every store's checkout. */
const ORDER_STEPS: readonly Point[] = [
  { icon: "check", title: ["اختر", "Choose"], line: ["تصفّح المنتجات واختر ما يناسبك.", "Browse the products and pick what suits you."] },
  { icon: "check", title: ["أضف إلى السلة", "Add to cart"], line: ["أضف المنتجات إلى سلتك.", "Add the products to your cart."] },
  { icon: "check", title: ["أكمل الطلب", "Place your order"], line: ["اكتب عنوانك ورقم هاتفك.", "Enter your address and phone number."] },
];

const point = (p: Point, line = true): KitBlock => ({ type: "feature", settings: { icon: p.icon, title: bi(...p.title), line: line ? bi(...p.line) : bi("", "") } });
const points = (list: readonly Point[], line = true): KitBlock[] => list.map((p) => point(p, line));

/** The section's defaults spelled out, so each entry reads as the whole look. */
const BASE: KitSettings = { layout: "row", columns: 4, marker: "icon", icon_style: "plain", tone: "page", align: "start", rules: false, highlight_last: false };

const FEATURE_WORDS = ["features", "benefits", "why us", "مميزات", "لماذا نحن", "ليه احنا"];
const words = (...more: string[]): readonly string[] => [...FEATURE_WORDS, ...more];

const entry = (id: string, name: [string, string], settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "features", kit: "features", name: bi(...name), make: () => features(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const FEATURE_ENTRIES: readonly LibraryEntry[] = [
  entry("features-classic", ["مميزات كلاسيك", "Classic features"],
    { rules: true },
    points(POINTS), words("classic", "ruled", "row", "كلاسيك", "صف")),
  entry("features-icon-cards", ["بطاقات بأيقونات", "Icon cards"],
    { layout: "cards", align: "center", eyebrow: bi("لماذا تشتري منا", "Why shop with us"), heading: bi("تسوّق وأنت مطمئن", "Shop with peace of mind") },
    points(POINTS), words("icons", "cards", "أيقونات", "بطاقات")),
  entry("features-columns", ["أعمدة بسيطة", "Plain columns"],
    { layout: "columns", columns: 3, align: "center", icon_style: "circle", eyebrow: bi("لماذا تشتري منا", "Why shop with us"), heading: bi("كل ما تحتاج معرفته", "All you need to know"), line: bi("التفاصيل التي تساعدك على الاختيار.", "The details that help you choose.") },
    points(POINTS.slice(0, 3)), words("columns", "icons", "centred", "أعمدة")),
  entry("features-ruled", ["صف مقسم", "Ruled row"],
    { layout: "ruled", marker: "number" },
    points(POINTS), words("ruled", "numbers", "minimal", "أرقام", "خطوط")),
  entry("features-side-title", ["عنوان جانبي", "Side title list"],
    { layout: "side", icon_style: "square", heading: bi("لماذا تتسوق معنا", "Why shop with us"), line: bi("أربعة أمور نهتم بها في كل منتج.", "Four things we care about in every product.") },
    points(POINTS), words("side title", "editorial", "about", "عنوان جانبي")),
  entry("features-ticker", ["شريط مميزات", "Feature band"],
    { layout: "band", tone: "brand", align: "center" },
    points(POINTS, false), words("ticker", "band", "strip", "شريط")),
  entry("features-trust-band", ["شريط الثقة", "Trust band"],
    { tone: "shelf", icon_style: "circle" },
    points(POINTS), words("trust", "band", "ثقة", "شريط")),
  entry("features-bento", ["بينتو مميزات", "Feature bento"],
    { layout: "bento", icon_style: "circle", columns: 3, eyebrow: bi("قبل أن تطلب", "Before you order"), heading: bi("كل ما تحتاج معرفته قبل الطلب", "All you need to know before you order"), button: bi("من نحن", "About us"), link: "/about" },
    points(POINTS.slice(0, 3)), words("bento", "tiles", "بينتو", "مربعات")),
  entry("features-steps", ["خطوات الطلب", "Order steps"],
    { layout: "steps", columns: 3, marker: "number", align: "center", highlight_last: true, heading: bi("الطلب في ٣ خطوات", "Order in 3 steps") },
    points(ORDER_STEPS), words("steps", "how to order", "process", "خطوات", "طريقة الطلب")),
  entry("features-orbit", ["نقاط حول المنتج", "Orbit points"],
    { layout: "orbit", marker: "number", align: "center", heading: bi("لماذا ستحبه", "Why you will love it"), image: photoSlot("photo", 4), image_alt: bi("صورة المنتج", "Product photo") },
    points(PRODUCT_POINTS), words("product", "points", "photo", "منتج", "نقاط")),
  entry("features-checklist", ["صورة وقائمة", "Photo checklist"],
    { layout: "photo", marker: "check", eyebrow: bi("قبل الطلب", "Before you order"), heading: bi("كل التفاصيل قبل أن تطلب", "Every detail before you order"), line: bi("صور كل منتج ومواصفاته وسعره واضحة، لتطلب وأنت مطمئن.", "Every product shows its photos, specs and price, so you can order with confidence."), button: bi("كل المنتجات", "All products"), link: "/products", image: photoSlot("photo", 5), image_alt: bi("منتجات المتجر", "Store products") },
    CHECKLIST.map((title) => ({ type: "feature", settings: { icon: "check", title: bi(...title), line: bi("", "") } })), words("checklist", "how we work", "photo", "قائمة", "كيف نعمل")),
  // The kit's settings-based sections (their schema is bound by the themes' `promisesBinds` and `stepsBinds`).
  {
    id: "promises", category: "features", kit: "promises",
    name: bi("مميزات بأيقونات", "Promises with icons"),
    make: () => promises(), keywords: KIT_KEYWORDS.promises,
  },
  {
    id: "steps", category: "features", kit: "steps",
    name: bi("خطوات مرقمة", "Numbered steps"),
    make: () => steps(), keywords: KIT_KEYWORDS.steps,
  },
];
