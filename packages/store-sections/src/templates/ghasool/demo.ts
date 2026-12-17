/**
 * Ghasool's demo store and its own content (`ghasool`, an alternate template
 * of the `skincare` niche for its natural side: soap bars, oils, butters and
 * scrubs, clay masks and loofahs; no niche pack).
 *
 * Photos: NOT generated yet. Every photo is listed with its Codex prompt in
 * `.editions-inbox/16-alternates/skincare-ghasool/PROMPTS.md` (23 images, in
 * the theme's palette: kaolin grey, rose clay, charcoal plum, olive-oil gold,
 * with warm oak), and the URLs below point at the planned folder
 * `library-media/editions/skincare-ghasool/` (`editionPhoto`), not shared with
 * Pure, the niche's primary. Product packshots are white 1:1, the product
 * stage. Slots: the hero is `scene-hero-wide` (bars curing on a wooden
 * drying rack); the categories' photos are `scene-tile-1..4` in category
 * order; the banner is `scene-banner` (the rack, wide); the About page is
 * `scene-story`; the press's four round photos are `ingredient-*`
 * (`photos.custom.press-N`).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the products and their ingredients, true
 * for any natural soap and oils shop, simple MSA. No effect, health or skin
 * claim (nothing heals, whitens, treats or is "100% natural"), no
 * certification, rating, count or service. No copy holds the theme's name,
 * which the Liquid checks forbid in section settings. No React here.
 */
import { L } from "../../designs/_kit";
import { editionPhoto } from "../editions/media";
import type { LookDefaults } from "../editions/types";
import { demoStore, type DemoProductRow } from "../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "skincare-ghasool";
/**
 * Photos made again after the check by eye (2026-12-17): the first charcoal
 * bar was shot near eye level, off the set's raised angle. Uploads never
 * overwrite, so it uses the `-2` file.
 */
const REMADE: ReadonlySet<string> = new Set(["charcoal-soap"]);
const file = (name: string) => (REMADE.has(name) ? `${name}-2` : name);
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/**
 * The four ingredients of the press, in tile order (`photos.custom.press-N`): tile N opens the store's Nth
 * category, so they follow the demo's categories: olive oil (soap bars), black seed (oils), shea (butters and
 * scrubs), clay (clay masks and loofahs). The press takes a fifth; the demo leaves it empty.
 */
export const INGREDIENTS = ["olive", "black-seed", "shea", "clay"] as const;

/** Ghasool's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("صابون وزيوت ومقشّرات وأقنعة طين", "Soap, oils, scrubs and clay masks")],
  hero: {
    alt: L("قطع صابون بألوان هادئة على رف خشبي للتجفيف", "Bars of soap in quiet colours on a wooden drying rack"),
    eyebrow: L("للعناية والاستحمام", "Bath and care"),
    title: L("صابون وزيوت ومقشّرات", "Soap, oils and scrubs"),
    line: L("قطع صابون وزيوت وزبدة ومقشّرات وأقنعة طين، ولكل منتج مكوّناته في صفحته.", "Soap bars, oils, butters, scrubs and clay masks, each with its ingredients on its page."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث الصابون والزيوت في المتجر.", "The newest soaps and oils in the shop."),
    },
  },
  banner: {
    alt: L("رف خشبي طويل عليه صفوف من قطع الصابون", "A long wooden rack with rows of soap bars"),
    title: L("اختر قطعتك من الرف", "Pick your bar from the rack"),
    line: L("قطع بألوان وروائح مختلفة، ولكل قطعة صفحتها ومكوّناتها.", "Bars in different colours and scents, each with its own page and ingredients."),
    cta: L("كل المنتجات", "All products"),
  },
  story: {
    alt: L("قطع صابون مقطّعة من قالب على طاولة خشبية", "Bars of soap cut from a block on a wooden table"),
  },
  newsletter: {
    title: L("جديد الصابون والزيوت", "New soaps and oils"),
    line: L("رسالة عند وصول منتجات جديدة إلى المتجر.", "A letter when new products arrive in the shop."),
  },
  footer: { line: L("صابون وزيوت وزبدة ومقشّرات وأقنعة طين.", "Soap, oils, butters, scrubs and clay masks.") },
  about: {
    title: L("صابون وزيوت ومقشّرات", "Soap, oils and scrubs"),
    line: L("منتجات للاستحمام والعناية اليومية.", "Products for the bath and everyday care."),
    alt: L("قطع صابون مقطّعة من قالب على طاولة خشبية", "Bars of soap cut from a block on a wooden table"),
    text: L(
      "نختار قطع الصابون والزيوت والزبدة والمقشّرات وأقنعة الطين للاستخدام اليومي.\nوتجد مكوّنات كل منتج وطريقة استخدامه في صفحته.",
      "We choose soap bars, oils, butters, scrubs and clay masks for everyday use.\nEach product's page lists its ingredients and how to use it.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو مكوّن.", "Ask us about any product or ingredient."),
  },
  faq: {
    line: L("المكوّنات والاستخدام والطلبات.", "Ingredients, use and orders."),
    items: [
      { question: L("أين أجد مكوّنات المنتج؟", "Where do I find a product's ingredients?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("كيف أستخدم المنتج؟", "How do I use a product?"), answer: L("طريقة الاستخدام مكتوبة في صفحة كل منتج، وتواصل معنا لأي سؤال.", "Each product's page explains how to use it; contact us with any question.") },
      { question: L("كيف أحفظ قطعة الصابون؟", "How should I keep a soap bar?"), answer: L("في مكان جاف، على صحن يصرّف الماء بين الاستخدامات.", "Somewhere dry, on a dish that drains between uses.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: {
    "seal-top": L("زيوت", "Oils"),
    "seal-word": L("صابون", "Soap"),
    "seal-bottom": L("مقشّرات", "Scrubs"),
    "panel-cta": L("تسوّق", "Shop"),
    "press-title": L("تسوّق حسب المكوّن", "Shop by ingredient"),
    "press-line": L("اختر المكوّن، ثم القسم الذي تجده فيه.", "Pick an ingredient, then the section you find it in."),
    "press-1-title": L("زيت الزيتون", "Olive oil"),
    "press-1-line": L("زيت أخضر ذهبي يُعصر من ثمار الزيتون.", "A green-gold oil pressed from olives."),
    "press-2-title": L("حبة البركة", "Black seed"),
    "press-2-line": L("بذور سوداء صغيرة يُعصر منها زيت داكن.", "Small black seeds pressed into a dark oil."),
    "press-3-title": L("زبدة الشيا", "Shea butter"),
    "press-3-line": L("زبدة كريمية من بذور شجرة الشيا.", "A creamy butter from the nuts of the shea tree."),
    "press-4-title": L("الطين", "Clay"),
    "press-4-line": L("مسحوق طين ناعم يُخلط بالماء.", "A fine clay powder mixed with water."),
    "steps-title": L("كيف تُصنع قطعة الصابون", "How a soap bar is made"),
    "step-1-title": L("التقطيع", "Cut"),
    "step-1-line": L("يُصبّ الخليط في قالب، ثم يُقطّع إلى قطع.", "The mix is poured into a mould, then cut into bars."),
    "step-2-title": L("التجفيف", "Cure"),
    "step-2-line": L("تُترك القطع على رفوف لتجف قبل البيع.", "The bars rest on racks to dry before they are sold."),
    "step-3-title": L("التغليف", "Wrap"),
    "step-3-line": L("تُغلّف القطع وتُجهَّز للطلب.", "The bars are wrapped and made ready to order."),
  },
  photos: {
    hero: { wide: scene("hero-wide") },
    story: scene("story"),
    banner: scene("banner"),
    about: scene("story"),
    custom: Object.fromEntries(INGREDIENTS.map((name, i) => [`press-${i + 1}`, photo(`ingredient-${name}`)])),
  },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, all from the first three categories; the clay and loofahs come
 * last, so the category row (the 4th category) repeats none of the two grids.
 */
const pieces: Piece[] = [
  ["olive-oil-soap", "soap", "صابون زيت الزيتون", "Olive oil soap", 120, "قطعة صابون بزيت الزيتون بلون أخضر فاتح.", "A bar of olive oil soap in pale green."],
  ["black-seed-oil", "oils", "زيت حبة البركة", "Black seed oil", 180, "زيت حبة البركة في زجاجة بقطّارة.", "Black seed oil in a dropper bottle."],
  ["shea-butter", "butters-scrubs", "زبدة الشيا", "Shea butter", 260, "زبدة الشيا في برطمان زجاجي بغطاء معدني.", "Shea butter in a glass jar with a metal lid."],
  ["rose-clay-soap", "soap", "صابون الطين الوردي", "Rose clay soap", 130, "قطعة صابون بالطين الوردي بلون وردي هادئ.", "A bar of rose clay soap in soft pink."],
  ["sweet-almond-oil", "oils", "زيت اللوز الحلو", "Sweet almond oil", 170, "زيت اللوز الحلو في زجاجة كهرمانية.", "Sweet almond oil in an amber bottle."],
  ["coffee-scrub", "butters-scrubs", "مقشّر القهوة", "Coffee scrub", 210, "مقشّر بالقهوة المطحونة في برطمان زجاجي.", "A ground-coffee scrub in a glass jar."],
  ["charcoal-soap", "soap", "صابون الفحم", "Charcoal soap", 130, "قطعة صابون بالفحم بلون أسود.", "A bar of charcoal soap in black."],
  ["rosemary-oil", "oils", "زيت إكليل الجبل", "Rosemary oil", 190, "زيت إكليل الجبل في زجاجة بقطّارة.", "Rosemary oil in a dropper bottle."],
  ["sugar-rose-scrub", "butters-scrubs", "مقشّر السكر والورد", "Sugar and rose scrub", 220, "مقشّر بالسكر وبتلات الورد في برطمان زجاجي.", "A sugar scrub with rose petals in a glass jar."],
  ["green-clay-mask", "clay-loofah", "قناع الطين الأخضر", "Green clay mask", 150, "مسحوق طين أخضر في برطمان، يُخلط بالماء قبل الاستخدام.", "Green clay powder in a jar, mixed with water before use."],
  ["red-clay-powder", "clay-loofah", "مسحوق الطين الأحمر", "Red clay powder", 150, "مسحوق طين أحمر في كيس ورقي.", "Red clay powder in a paper pouch."],
  ["bath-loofah", "clay-loofah", "ليفة استحمام", "Bath loofah", 90, "ليفة استحمام من نبات اللوف بحبل للتعليق.", "A bath loofah made from the luffa plant, with a hanging cord."],
];

const catalogue = demoStore({
  name: L("غسول", "Ghasool"),
  description: L("صابون وزيوت وزبدة ومقشّرات وأقنعة طين.", "Soap, oils, butters, scrubs and clay masks."),
  categories: [
    ["soap", "صابون", "Soap bars", scene("tile-1")],
    ["oils", "زيوت", "Oils", scene("tile-2")],
    ["butters-scrubs", "زبدة ومقشّرات", "Butters and scrubs", scene("tile-3")],
    ["clay-loofah", "أقنعة طين وليف", "Clay masks and loofahs", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === pieces[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
