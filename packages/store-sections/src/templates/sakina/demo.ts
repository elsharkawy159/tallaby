/**
 * Sakina's demo store and its own content: Sakina, a shop of prayer mats,
 * prayer beads (misbahas), lanterns and gift sets. The theme is native for
 * the `prayer-essentials` niche (no pack): this content is the niche's.
 *
 * Photos: generated with Codex on 2026-12-16 from the prayer-essentials brief
 * of `docs/systems/editions-photos.md` (Wave 14), in the theme's palette
 * (ivory, emerald, gold, sand), checked by eye (no people or hands, no
 * writing or calligraphy, geometric patterns only) and uploaded to
 * library-media `editions/prayer-essentials/`. Twelve white 1:1 packshots
 * (three per category) and eight scenes: the hero's arch takes the tall scene
 * (a folded mat and a misbaha by an arched window), the about page the wide
 * one (an emerald mat in a sunlit room), the tiles are the categories'
 * images, the banner (a long shelf of lanterns, beads and mats) sits on the
 * dark gift band, the story is a small shop's shelves of folded mats.
 *
 * `CONTENT` reaches the sections only through `BIND` (home.ts). Copy follows
 * the template-copywriter skill: about the products only, respectful and
 * simple; no religious rulings, no verses or quotes, no claim of blessing or
 * reward, no service the seller may not offer; gift wording (Ramadan, Eid, a
 * new home) only. `sold90` only orders the best sellers; it is never shown.
 * No React here.
 */
import { L } from "../../designs/_kit";
import type { LookDefaults } from "../editions/types";
import { editionPhoto } from "../editions/media";
import { demoStore, type DemoProductRow } from "../library-template";

export const NICHE = "prayer-essentials";
const photo = (slug: string) => editionPhoto(NICHE, slug);
const scene = (slot: string) => editionPhoto(NICHE, `scene-${slot}`);

/** Sakina's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("مقاس وخامة كل منتج في صفحته", "Every product's size and material are on its page")],
  hero: {
    alt: L("سجادة صلاة بيج مطوية وسبحة خشب على مقعد بجانب نافذة مقوّسة", "A folded beige prayer mat and wooden prayer beads on a stool by an arched window"),
    eyebrow: L("لرمضان والعيد وكل يوم", "For Ramadan, Eid and every day"),
    title: L("سجاجيد صلاة وسبح", "Prayer mats and prayer beads"),
    line: L("سجاجيد وسبح وفوانيس وأطقم هدايا بألوان هادئة.", "Prayer mats, prayer beads, lanterns and gift sets in calm colours."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  categories: {
    title: L("تسوّق حسب القسم", "Shop by category"),
    line: L("سجاجيد وسبح وفوانيس وأطقم هدايا.", "Mats, prayer beads, lanterns and gift sets."),
  },
  products: {
    primary: {
      title: L("الأكثر اختيارًا", "Most chosen"),
      line: L("أكثر أربعة منتجات يطلبها العملاء.", "The four products customers order most."),
    },
  },
  banner: {
    alt: L("رف طويل عليه فوانيس نحاسية وسبح وسجاجيد مطوية", "A long shelf of brass lanterns, prayer beads and folded mats"),
    eyebrow: L("للهدايا", "For gifts"),
    title: L("أطقم هدايا للصلاة", "Prayer gift sets"),
    line: L("سجادة وسبحة معًا، هدية لرمضان أو العيد أو بيت جديد.", "A prayer mat and prayer beads together, a gift for Ramadan, Eid or a new home."),
    cta: L("تصفّح الهدايا", "Browse gifts"),
  },
  story: {
    alt: L("رفوف خشبية عليها سجاجيد صلاة مطوية بألوان هادئة", "Wooden shelves of folded prayer mats in calm colours"),
    eyebrow: L("عن المتجر", "About the shop"),
    title: L("مستلزمات الصلاة في مكان واحد", "Prayer essentials in one place"),
    text: L(
      "سجاجيد صلاة وسبح وفوانيس وأطقم هدايا بخامات وألوان هادئة، ومقاس وخامة كل منتج مذكوران في صفحته.",
      "Prayer mats, prayer beads, lanterns and gift sets in calm materials and colours, with each product's size and material on its page.",
    ),
    cta: L("اعرف المزيد", "Learn more"),
  },
  promises: { title: L("قبل أن تطلب", "Before you order") },
  trust: [
    { title: L("تفاصيل واضحة", "Clear details"), line: L("المقاس والخامة في صفحة كل منتج", "Size and material on every product page") },
    { title: L("للبيت وللهدايا", "For home and for gifts"), line: L("سجاجيد وسبح وفوانيس وأطقم هدايا", "Mats, prayer beads, lanterns and gift sets") },
    { title: L("صورة لكل منتج", "A photo of every product"), line: L("صورة واضحة لكل منتج قبل الطلب", "A clear photo of every product before you order") },
    { title: L("تواصل معنا", "Contact us"), line: L("اسألنا عن أي منتج قبل الطلب", "Ask us about any product before you order") },
  ],
  newsletter: {
    title: L("جديد المتجر", "New in the shop"),
    line: L("رسالة عن المنتجات الجديدة وأطقم الهدايا.", "A letter about new products and gift sets."),
  },
  footer: { line: L("سجاجيد صلاة وسبح وفوانيس وأطقم هدايا.", "Prayer mats, prayer beads, lanterns and gift sets.") },
  about: {
    title: L("مستلزمات الصلاة والهدايا", "Prayer essentials and gifts"),
    line: L("سجاجيد صلاة وسبح وفوانيس وأطقم هدايا.", "Prayer mats, prayer beads, lanterns and gift sets."),
    alt: L("سجادة صلاة خضراء في غرفة هادئة بجانب فانوس نحاسي وسبحة", "An emerald prayer mat in a calm room beside a brass lantern and prayer beads"),
    text: L(
      "نجمع سجاجيد الصلاة والسبح والفوانيس وأطقم الهدايا في متجر واحد.\nونذكر مقاس وخامة كل منتج في صفحته، لتختار ما يناسبك أو ما تهديه.",
      "We bring prayer mats, prayer beads, lanterns and gift sets together in one shop.\nEach product's page lists its size and material, so you can choose for yourself or for a gift.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي منتج أو عن طلب هدايا.", "Ask us about any product or a gift order."),
  },
  faq: {
    line: L("المنتجات والطلبات.", "Products and orders."),
    items: [
      { question: L("أين أجد مقاس السجادة وخامتها؟", "Where do I find a mat's size and material?"), answer: L("مقاس وخامة كل منتج مذكوران في صفحته.", "Each product's size and material are on its page.") },
      { question: L("هل يمكنني طلب كمية كبيرة للهدايا؟", "Can I order a large quantity for gifts?"), answer: L("نعم، تواصل معنا لمعرفة الكميات المتاحة.", "Yes, contact us to check the quantities available.") },
      { question: L("كيف أطلب؟", "How do I order?"), answer: L("أضف المنتجات إلى السلة، ثم أكمل بيانات الطلب.", "Add products to your cart, then complete your order details.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  photos: { hero: { wide: scene("hero-wide"), tall: scene("hero-tall") }, story: scene("story"), banner: scene("banner"), about: scene("hero-wide") },
};

type Piece = [slug: string, category: string, ar: string, en: string, price: number, sold90: number, detailAr: string, detailEn: string];
/** Newest first. Best sellers (`sold90`): one of each category in the main grid, the next one of each in the library grid. */
const pieces: Piece[] = [
  ["emerald-velvet-prayer-mat", "prayer-mats", "سجادة صلاة قطيفة خضراء", "Emerald velvet prayer mat", 650, 400, "سجادة صلاة من القطيفة بلون أخضر زمردي وإطار هندسي بخيط ذهبي.", "An emerald velvet prayer mat with a geometric border in gold thread."],
  ["wooden-misbaha", "prayer-beads", "سبحة خشب", "Wooden prayer beads", 180, 360, "سبحة من حبات خشب داكن مستديرة بشرابة من الخشب.", "Prayer beads of round dark wood with a wooden tassel."],
  ["brass-lantern", "lanterns-decor", "فانوس نحاسي", "Brass lantern", 580, 300, "فانوس صغير من النحاس بنقوش هندسية مفرّغة وألواح زجاج.", "A small brass lantern with pierced geometric metalwork and glass panels."],
  ["prayer-gift-box", "gift-sets", "طقم هدية للصلاة", "Prayer gift box", 1250, 280, "علبة قطيفة خضراء فيها سجادة صلاة وسبحة وزجاجة عطر صغيرة.", "A green velvet box with a prayer mat, prayer beads and a small perfume bottle."],
  ["travel-prayer-mat", "prayer-mats", "سجادة صلاة للسفر", "Travel prayer mat", 280, 220, "سجادة صلاة خفيفة بلون بيج تُلف وتُحفظ في حقيبة صغيرة.", "A light beige prayer mat that rolls up into a small pouch."],
  ["crystal-misbaha", "prayer-beads", "سبحة كريستال", "Crystal prayer beads", 320, 200, "سبحة من حبات كريستال شفافة بشرابة ذهبية.", "Prayer beads of clear crystal with a gold tassel."],
  ["geometric-wall-art", "lanterns-decor", "لوحة نقش هندسي", "Geometric wall art", 890, 120, "لوحة بنجمة هندسية ذهبية على خلفية عاجية في إطار نحاسي رفيع.", "A gold geometric star on ivory in a thin brass frame."],
  ["ivory-prayer-scarf", "gift-sets", "طرحة صلاة عاجية", "Ivory prayer scarf", 380, 150, "طرحة صلاة واسعة من القطن بلون عاجي.", "A large ivory cotton prayer scarf."],
  ["kids-padded-prayer-mat", "prayer-mats", "سجادة صلاة للأطفال", "Kids' padded prayer mat", 350, 90, "سجادة صلاة صغيرة ومبطّنة بلون أزرق فاتح.", "A small padded prayer mat in pale blue."],
  ["amber-misbaha", "prayer-beads", "سبحة كهرمان", "Amber prayer beads", 950, 70, "سبحة من حبات كهرمان بلون العسل.", "Prayer beads of honey-coloured amber."],
  ["prayer-mat-basket", "lanterns-decor", "سلة سجاجيد صلاة", "Prayer mat basket", 750, 60, "سلة من الخوص فيها ثلاث سجاجيد صلاة ملفوفة بثلاثة ألوان.", "A woven basket holding three rolled prayer mats in three colours."],
  ["white-prayer-cap", "gift-sets", "طاقية صلاة بيضاء", "White prayer cap", 120, 50, "طاقية صلاة بيضاء من التريكو.", "A white knitted prayer cap."],
];

const catalogue = demoStore({
  name: L("سكينة", "Sakina"),
  description: L("سجاجيد صلاة وسبح وفوانيس وأطقم هدايا.", "Prayer mats, prayer beads, lanterns and gift sets."),
  categories: [
    ["prayer-mats", "سجاجيد الصلاة", "Prayer mats", scene("tile-1")],
    ["prayer-beads", "السبح", "Prayer beads", scene("tile-2")],
    ["lanterns-decor", "فوانيس وديكور", "Lanterns and decor", scene("tile-3")],
    ["gift-sets", "أطقم هدايا وملابس صلاة", "Gift sets and prayer wear", scene("tile-4")],
  ],
  products: pieces.map(([slug, category, ar, en, price, sold90, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), sold90, isFeatured: category === "gift-sets" },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
