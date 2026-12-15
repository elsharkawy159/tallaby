/**
 * The image-text category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/image-text.md`): the 17 tree designs of
 * `designs/image-text/` as presets of `story` (extended with runtime
 * settings), the new `image-rows` and `photo-detail` sections, and the
 * existing `features`, `gallery-shop-look` and `rich-text` sections; plus the
 * two `story` seed entries, moved here from `seed.ts`. Entry ids are the
 * design ids.
 *
 * Copy follows `template-copywriter`: about the products and how the store
 * shows them, true for any store; no founder story, no team, no "made to
 * last" or price claims. The trees' people photos are product photo slots.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { features } from "../../sections/features";
import { galleryShopLook } from "../../sections/gallery-shop-look";
import { imageRows } from "../../sections/image-rows";
import { photoDetail } from "../../sections/photo-detail";
import { richText } from "../../sections/rich-text";
import { story } from "../../sections/story";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import { KIT_KEYWORDS } from "../keywords";
import type { LibraryEntry } from "../types";

const photo = (n: number) => photoSlot("photo", n);
type Pair = [string, string];
const t = (ar: string, en: string) => bi(ar, en);
const EMPTY = t("", "");

const WORDS = ["image with text", "photo and text", "صورة ونص", "صورة وكلام"];
const words = (...more: string[]): readonly string[] => [...WORDS, ...more];

/** The story section's defaults spelled out, so each entry reads as the whole look. */
const STORY_BASE: KitSettings = { layout: "split", media_side: "start", ratio: "portrait", tone: "page", button_style: "solid" };
const storyEntry = (id: string, name: Pair, settings: KitSettings, keywords: readonly string[], blocks?: KitBlock[]): LibraryEntry => ({
  id, category: "image-text", kit: "story", name: bi(...name), make: () => story(), settings: { ...STORY_BASE, ...settings }, ...(blocks && { blocks }), keywords,
});

const item = (n: number, title: Pair, text: Pair, alt: Pair = title): KitBlock => ({
  type: "item", settings: { image: photo(n), image_alt: bi(...alt), title: bi(...title), text: bi(...text) },
});
const note = (x: number, y: number, title: Pair, text: Pair): KitBlock => ({ type: "note", settings: { x, y, title: bi(...title), text: bi(...text) } });
const feature = (icon: string, title: Pair, line: Pair): KitBlock => ({ type: "feature", settings: { icon, title: bi(...title), line: bi(...line) } });

export const IMAGE_TEXT_ENTRIES: readonly LibraryEntry[] = [
  // The story section: a photo beside the words, in six layouts.
  storyEntry("about-classic", ["قصتنا كلاسيك", "Classic story"], {
    ratio: "landscape",
    eyebrow: t("حكايتنا", "Our story"), heading: t("منتجات للاستخدام اليومي", "Products for everyday use"),
    text: t("نختار منتجات تتحمّل الاستخدام اليومي، ونعرض تفاصيل كل منتج بوضوح.", "We choose products made for everyday use and show each one's details clearly."),
    text_2: t("تواصل معنا لأي سؤال عن منتجاتنا.", "Contact us with any question about our products."),
    button: t("تعرّف علينا", "Get to know us"), link: "/about", image: photo(2), image_alt: t("صورة المتجر", "Store photo"),
  }, words("about", "story", "classic", "قصتنا", "من نحن", "كلاسيك")),
  storyEntry("about-fullbleed", ["صورة ونص بعرض الشاشة", "Edge-to-edge split"], {
    ratio: "square",
    eyebrow: t("حكايتنا", "Our story"), heading: t("تفاصيل صغيرة تصنع الفرق", "Small details make the difference"),
    text: t("نختار كل قطعة بعناية، ونعرض صورها وتفاصيلها بوضوح لتختار وأنت مطمئن.", "We choose every piece with care and show its photos and details clearly, so you can choose with confidence."),
    button: t("اعرف أكثر", "Learn more"), link: "/about", image: photo(2), image_alt: t("صورة القصة", "Story photo"),
  }, words("about", "split", "full width", "من نحن", "قصة")),
  storyEntry("about-split-story", ["قصة بصورة جانبية", "Split story"], {
    eyebrow: t("عن المتجر", "About the store"), heading: t("تصميم مدروس وخامات مختارة", "Thoughtful design, chosen materials"),
    text: t("نختار كل قطعة بعناية لتبقى مميزة.", "We choose every piece with care so it stays special."),
    text_2: t("ونعرض لكل قطعة صورًا ومقاسات واضحة.", "Each piece comes with photos and clear sizes."),
    button: t("حكايتنا", "Our story"), link: "/about", image: photo(2), image_alt: t("صورة القصة", "Story photo"),
  }, words("about", "story", "tall photo", "من نحن", "قصة")),
  storyEntry("about-list", ["صورة وقائمة", "Photo and list"], {
    button_style: "link",
    eyebrow: t("مع كل منتج", "With every product"), heading: t("تفاصيل واضحة لكل منتج", "Clear details for every product"), text: EMPTY,
    button: t("اعرف أكثر", "Learn more"), link: "/about", image: photo(5), image_alt: t("صورة المتجر", "Store photo"),
  }, words("list", "points", "ticks", "قائمة", "نقاط"), [
    { type: "point", settings: { text: t("صور ومواصفات لكل منتج", "Photos and specs for every product") } },
    { type: "point", settings: { text: t("تفاصيل ومقاسات واضحة", "Clear details and sizes") } },
    { type: "point", settings: { text: t("تواصل معنا لأي سؤال", "Contact us with any question") } },
  ]),
  storyEntry("about-circle", ["إطار دائري", "Circle frame"], {
    layout: "circle", button_style: "outline",
    eyebrow: t("من نحن", "Who we are"), heading: t("نختار منتجات المتجر بعناية", "We pick every product with care"),
    text: t("نختار كل منتج بعناية، ونوضّح تفاصيله ومقاساته.", "We pick every product with care, with clear details and sizes."),
    button: t("تعرّف علينا", "Get to know us"), link: "/about", image: photo(0), image_alt: t("صورة المتجر", "Store photo"),
  }, words("circle", "round photo", "ring", "دائرة", "صورة دائرية")),
  storyEntry("about-inset", ["لوحة بصورة داخلية", "Inset panel"], {
    layout: "inset", media_side: "end",
    eyebrow: t("كيف نعمل", "How we work"), heading: t("تفاصيل واضحة لكل منتج", "Clear details for every product"),
    text: t("نعرض لكل منتج صورًا ومواصفات ومقاسات واضحة.", "Every product comes with photos, specs and clear sizes."),
    button: t("اعرف أكثر", "Learn more"), link: "/about", image: photo(7), image_alt: t("صورة المتجر", "Store photo"),
  }, words("panel", "brand colour", "bold", "لوحة", "لون المتجر")),
  storyEntry("about-two-tone", ["بانر بلونين", "Two-tone banner"], {
    layout: "two-tone", media_side: "end",
    eyebrow: t("مختارات المتجر", "Store picks"), heading: t("مختارات للاستخدام اليومي", "Picks for everyday use"),
    text: t("تصفّح منتجات اخترناها بعناية، بتفاصيل واضحة لكل منتج.", "Browse products we chose with care, with clear details for each one."),
    button: t("تسوّق الآن", "Shop now"), link: "/products", image: photo(2), image_alt: t("صورة البانر", "Banner photo"),
  }, words("banner", "two tone", "split", "بانر", "لونين")),
  storyEntry("about-overlap", ["صورة بكارت", "Overlap card"], {
    layout: "overlap",
    eyebrow: t("من داخل المتجر", "Inside the store"), heading: t("منتجات نختارها بعناية", "Products we choose with care"),
    text: t("نختار كل منتج بعناية، ونعرض صوره وتفاصيله بوضوح.", "We choose every product with care and show its photos and details clearly."),
    button: t("اعرف أكثر", "Learn more"), link: "/about", image: photo(4), image_alt: t("صورة المتجر", "Store photo"),
  }, words("overlap", "card", "wide photo", "بطاقة", "صورة عريضة")),
  storyEntry("about-wide", ["صورة عريضة وتعليق", "Wide photo caption"], {
    layout: "wide", eyebrow: EMPTY,
    heading: t("تفاصيل واضحة لكل منتج", "Clear details for every product"),
    text: t("نعرض لكل منتج صورًا ومواصفات واضحة لتختار وأنت مطمئن.", "Every product has photos and clear specs, so you can choose with confidence."),
    button: t("تعرّف على طريقة عملنا", "See how we work"), link: "/about", image: photo(6), image_alt: t("صورة المتجر", "Store photo"),
  }, words("wide", "caption", "editorial", "صورة عريضة", "تعليق")),
  storyEntry("story-media-start", ["صورة وكلام، الصورة في البداية", "Photo and text, photo first"], { media_side: "start" }, KIT_KEYWORDS.story),
  storyEntry("story-media-end", ["صورة وكلام، الصورة في النهاية", "Photo and text, photo last"], { media_side: "end" }, KIT_KEYWORDS.story),

  // Photo rows: rows, columns and steps beside a photo.
  {
    id: "about-rows", category: "image-text", kit: "image-rows",
    name: bi("صفوف متبادلة", "Alternating rows"),
    make: () => imageRows(),
    settings: { layout: "rows", marker: "number", first_side: "start", ratio: "landscape", tone: "page", eyebrow: EMPTY, heading: EMPTY, line: EMPTY },
    blocks: [
      item(4, ["نختار", "We choose"], ["نختار كل منتج بعناية قبل عرضه في المتجر.", "We choose every product with care before listing it."]),
      item(5, ["نوضّح", "We explain"], ["نعرض صورًا ومواصفات ومقاسات واضحة لكل منتج.", "We show photos, specs and clear sizes for every product."]),
      item(6, ["نساعدك", "We help"], ["تواصل معنا لأي سؤال قبل الطلب أو بعده.", "Contact us with any question, before or after you order."]),
    ],
    keywords: words("rows", "process", "how we work", "صفوف", "طريقتنا"),
  },
  {
    id: "about-stories", category: "image-text", kit: "image-rows",
    name: bi("ثلاث حكايات", "Three stories"),
    make: () => imageRows(),
    settings: { layout: "columns", marker: "step", first_side: "start", ratio: "landscape", tone: "page", eyebrow: t("كيف نعمل", "How it works"), heading: t("من اختيارنا إلى طلبك", "From our pick to your order"), line: EMPTY },
    blocks: [
      item(1, ["نختار", "We pick"], ["كل منتج بعناية.", "Every product with care."]),
      item(2, ["نراجع", "We check"], ["تفاصيل كل منتج قبل عرضه.", "Every product's details before listing."]),
      item(3, ["نساعدك", "We help"], ["في أي سؤال عن منتجاتنا.", "With any question about our products."]),
    ],
    keywords: words("three", "columns", "steps", "ثلاث صور", "خطوات"),
  },
  {
    id: "image-text-steps", category: "image-text", kit: "image-rows",
    name: bi("قصة بخطوات", "Story in steps"),
    make: () => imageRows(),
    settings: { layout: "steps", marker: "number", first_side: "start", ratio: "square", tone: "page", eyebrow: t("كيف نعمل", "How we work"), heading: t("من اختيارنا إلى طلبك", "From our pick to your order"), line: EMPTY },
    blocks: [
      item(4, ["نختار المنتجات", "We choose the products"], ["نختار كل منتج بعناية قبل أن يصل إلى المتجر.", "We choose every product with care before it reaches the shop."], ["منتجات مختارة", "Chosen products"]),
      item(5, ["نجهّز طلبك", "We prepare your order"], ["نراجع كل طلب ونجهّزه بعناية.", "We check every order and prepare it with care."], ["طلب جاهز", "A prepared order"]),
      item(6, ["نشحن طلبك", "We ship your order"], ["تظهر تكلفة الشحن ومدته عند إتمام الطلب.", "Shipping cost and time are shown at checkout."], ["طلب جاهز للشحن", "An order ready to ship"]),
    ],
    keywords: words("steps", "scroll", "sticky", "how it works", "خطوات", "قصة"),
  },

  // A photo in focus: before and after, notes on a product.
  {
    id: "about-before-after", category: "image-text", kit: "photo-detail",
    name: bi("قبل وبعد", "Before and after"),
    make: () => photoDetail(),
    settings: {
      layout: "compare", ratio: "wide", tone: "page",
      eyebrow: t("قبل وبعد", "Before and after"), heading: t("لاحظ الفرق بنفسك", "See the difference"),
      line: t("اسحب الفاصل يمينًا ويسارًا لترى المنتج قبل وبعد.", "Drag the handle left and right to see the product before and after."),
      image: photo(4), image_alt: t("بعد", "After"), image_before: photo(4), image_before_alt: t("قبل", "Before"), fade_before: true,
      button: t("تسوّق الآن", "Shop now"), link: "/products",
    },
    keywords: words("before and after", "compare", "slider", "results", "قبل وبعد", "مقارنة"),
  },
  {
    id: "about-product-anatomy", category: "image-text", kit: "photo-detail",
    name: bi("تفاصيل المنتج على الصورة", "Product anatomy"),
    make: () => photoDetail(),
    settings: {
      layout: "notes", ratio: "wide", tone: "page",
      eyebrow: t("التفاصيل", "The details"), heading: t("ما يميّز كل جزء", "What matters in every part"),
      line: t("اضغط على أي نقطة في الصورة لتقرأ تفاصيل هذا الجزء.", "Tap any dot on the photo to read about that part."),
      image: photo(1), image_alt: t("صورة المنتج", "Product photo"),
    },
    blocks: [
      note(28, 32, ["الخامة", "Material"], ["خامة مختارة للاستخدام اليومي.", "A material chosen for everyday use."]),
      note(66, 26, ["التشطيب", "Finish"], ["تشطيب نظيف في كل تفصيلة.", "A clean finish in every detail."]),
      note(72, 68, ["المقاس", "Size"], ["المقاسات كاملة في صفحة المنتج.", "Full sizes on the product page."]),
      note(34, 74, ["العناية", "Care"], ["طريقة العناية في صفحة المنتج.", "Care steps on the product page."]),
    ],
    keywords: words("product anatomy", "details", "hotspots", "dots", "تفاصيل المنتج", "نقط"),
  },

  // Looks of other kit sections.
  {
    id: "about-values", category: "image-text", kit: "features",
    name: bi("قيمنا", "Our values"),
    make: () => features(),
    settings: {
      layout: "cards", columns: 3, marker: "icon", icon_style: "square", tone: "shelf", align: "center", rules: false, highlight_last: false,
      heading: t("ما يهمنا", "What matters to us"), line: t("ثلاثة أمور نهتم بها في كل منتج.", "Three things we care about in every product."),
    },
    blocks: [
      feature("ruler", ["تفاصيل واضحة", "Clear details"], ["صور ومواصفات ومقاسات لكل منتج.", "Photos, specs and sizes for every product."]),
      feature("sparkle", ["اختيار بعناية", "Chosen with care"], ["نختار كل منتج قبل عرضه.", "We choose every product before listing it."]),
      feature("chat", ["نجيب عن أسئلتك", "We answer your questions"], ["تواصل معنا لأي سؤال.", "Contact us with any question."]),
    ],
    keywords: words("values", "mission", "about", "قيم", "مبادئ", "من نحن"),
  },
  {
    id: "about-shop-look", category: "image-text", kit: "gallery-shop-look",
    name: bi("تسوّق الإطلالة", "Shop the look"),
    make: () => galleryShopLook(),
    settings: {
      pins: "numbers", list: "boxed", photo_side: "start", ratio: "portrait", tone: "page",
      image: photo(0), image_alt: t("صورة الإطلالة", "Look photo"),
      eyebrow: t("الإطلالة", "The look"), heading: t("كل ما في الصورة", "Everything in the photo"),
      button: t("تسوّق الكل", "Shop all"), link: "/products",
      items: { source: "featured", limit: 3 },
    },
    blocks: [[44, 38], [56, 70], [24, 62]].map(([x, y]) => ({ type: "spot", settings: { x, y } })),
    keywords: words("shop the look", "lookbook", "shoppable", "تسوق الإطلالة", "إطلالة"),
  },
  {
    id: "about-panel", category: "image-text", kit: "rich-text",
    name: bi("لوحة الرسالة", "Mission panel"),
    make: () => richText(),
    settings: {
      layout: "columns", tone: "brand", align: "start", icon: "info", button_style: "button",
      heading: t("ما نهتم به", "What we care about"),
      text: t(
        "نختار كل منتج يدخل المتجر بعناية، ونوضّح تفاصيله لتختار بثقة.\nهدفنا منتجات جيدة وتفاصيل واضحة.",
        "We choose every product in the store with care and explain its details so you can choose with confidence.\nOur aim: good products with clear details.",
      ),
    },
    keywords: words("mission", "values", "text only", "رسالتنا", "من نحن"),
  },
];
