/**
 * Anbar's demo store and its own content (`anbar`, an alternate template of
 * the `perfumes` niche: perfume, body mist, perfume oils, musk, oud and
 * bakhoor; no niche pack).
 *
 * Photos: NOT generated yet. Every photo points at its planned path in
 * `library-media/editions/perfumes-anbar/` (`editionPhoto`); the prompts are in
 * `.editions-inbox/16-alternates/perfumes-anbar/PROMPTS.md` (one prompt per
 * file below), in the theme's palette (cognac amber, oud black, incense
 * smoke, sandalwood, resin gold). Packshots are bottles at 3:4 on one
 * alabaster paper (`STAGE_PAPER`), the product stage. When they arrive:
 * check each by eye (no people, hands or body parts, no text, labels or
 * logos on bottles or boxes), upload without overwrite, and write the date
 * here. Not shared with Shaza, the niche's primary.
 * Slots: the hero is `scene-hero-tall` (one amber bottle on stone); the
 * families' photos are `scene-tile-1..5` (oud, musk, floral, fresh, warm; in
 * category order warm is 4th and fresh 5th, each with its own tile); the story is
 * `scene-story` (a bakhoor burner, wide); the banner is `scene-banner` (a
 * bottle on a velvet tray, tall); the About page is `scene-hero-wide` (the
 * perfumer's cabinet).
 *
 * `CONTENT` holds the theme's own copy in kit slots; it reaches the sections
 * only through `BIND` (home.ts), as a niche pack's would. Copy follows the
 * template-copywriter skill: about the bottles and their notes, true for any
 * perfume shop, simple MSA. It says nothing about how long a scent lasts,
 * how far it carries, what an ingredient does, or where it comes from; no
 * "original", no ratings, counts or services. No copy holds the theme's
 * Arabic name (the Liquid checks forbid it in section settings), so the warm
 * family is «دافئ», not the resin it is named after.
 * No React here.
 */
import { L } from "../../../designs/_kit";
import { editionPhoto } from "../../editions/media";
import type { LookDefaults } from "../../editions/types";
import { demoStore, type DemoProductRow } from "../../library-template";

/** The photo folder: the niche plus the theme, since an alternate never shares its primary's photos. */
export const PHOTO_FOLDER = "perfumes-anbar";
/**
 * Photos made again after the check by eye (2026-12-17): the first body
 * mists were far bigger than the set (and the first musk remake came back
 * amber), and two scenes had bottles too close to known brands. Uploads never
 * overwrite, so these point at the later file.
 */
const REMADE: Readonly<Record<string, string>> = {
  "musk-body-mist": "musk-body-mist-3",
  "jasmine-body-mist": "jasmine-body-mist-2",
  "bergamot-body-mist": "bergamot-body-mist-2",
  "scene-hero-wide": "scene-hero-wide-2",
  "scene-tile-5": "scene-tile-5-2",
};
const file = (name: string) => REMADE[name] ?? name;
const photo = (slug: string) => editionPhoto(PHOTO_FOLDER, file(slug));
const scene = (slot: string) => editionPhoto(PHOTO_FOLDER, file(`scene-${slot}`));

/**
 * The scent families, in category order: the board lists each family's notes
 * under the category whose name holds the family's name (`contains`), so each
 * category name below holds its family's name in both languages.
 */
export const FAMILIES: readonly { name: ReturnType<typeof L>; notes: ReturnType<typeof L> }[] = [
  { name: L("عود", "Oud"), notes: L("عود، زعفران، ورد", "Oud, saffron, rose") },
  { name: L("مسك", "Musk"), notes: L("مسك أبيض، بودرة، قطن", "White musk, powder, cotton") },
  { name: L("زهري", "Floral"), notes: L("ياسمين، ورد، زهر البرتقال", "Jasmine, rose, orange blossom") },
  { name: L("دافئ", "Warm"), notes: L("فانيليا، قرفة، خشب الصندل", "Vanilla, cinnamon, sandalwood") },
  { name: L("منعش", "Fresh"), notes: L("برغموت، ليمون، نعناع", "Bergamot, lemon, mint") },
];

/** Anbar's own copy, in kit slots; `store` and `photos.tiles` come from `DEMO`. */
export const CONTENT: LookDefaults = {
  announcement: [L("عود ومسك وعطور زهرية ومنعشة", "Oud, musk, floral and fresh scents")],
  hero: {
    alt: L("زجاجة عطر بلون الكهرمان على قاعدة من الحجر", "An amber glass perfume bottle on a stone plinth"),
    title: L("عطور وعود ومسك", "Perfume, oud and musk"),
    line: L("عطور ومعطّرات جسم وزيوت عطرية وبخور.", "Perfumes, body mists, perfume oils and bakhoor."),
    cta: L("تسوّق العطور", "Shop fragrances"),
  },
  categories: {
    title: L("تسوّق حسب العائلة العطرية", "Shop by scent family"),
    line: L("اختر العائلة، ثم العطر.", "Pick a family, then the scent."),
  },
  products: {
    primary: {
      title: L("وصل حديثًا", "New in"),
      line: L("أحدث العطور ومعطّرات الجسم في المتجر.", "The newest perfumes and body mists in the shop."),
    },
  },
  story: {
    alt: L("مبخرة نحاسية يتصاعد منها دخان البخور على صينية نحاسية", "A brass incense burner with rising smoke on a brass tray"),
    eyebrow: L("بخور وزيوت", "Bakhoor and oils"),
    title: L("بخور ومباخر وزيوت عطرية", "Bakhoor, burners and perfume oils"),
    text: L("قطع بخور وعود للتبخير، ومباخر، وزيوت عطرية في قوارير صغيرة.", "Bakhoor and oud chips for burning, incense burners, and perfume oils in small bottles."),
    cta: L("تسوّق الآن", "Shop now"),
  },
  banner: {
    alt: L("زجاجة عطر على صينية من المخمل مع بتلات ورد مجففة", "A perfume bottle on a velvet tray with dried rose petals"),
    title: L("عطر يُهدى", "A scent to give"),
    line: L("اختر عطرًا أو معطّر جسم أو زيتًا عطريًا هدية.", "Choose a perfume, a body mist or a perfume oil as a gift."),
    cta: L("كل العطور", "All fragrances"),
  },
  newsletter: {
    title: L("جديد العطور", "New fragrances"),
    line: L("رسالة عند وصول عطور جديدة إلى المتجر.", "A letter when new fragrances arrive in the shop."),
  },
  footer: { line: L("عطور وعود ومسك وبخور.", "Perfume, oud, musk and bakhoor.") },
  about: {
    title: L("عطور وزيوت عطرية وبخور", "Perfumes, perfume oils and bakhoor"),
    line: L("عود ومسك وعطور زهرية ومنعشة ودافئة.", "Oud, musk, floral, fresh and warm scents."),
    alt: L("خزانة خشبية بأرفف عليها زجاجات عطر بألوان الكهرمان والزجاج الشفاف", "A wooden cabinet with shelves of amber and clear perfume bottles"),
    text: L(
      "نختار عطورًا ومعطّرات جسم وزيوتًا عطرية وبخورًا، ونرتّبها حسب العائلة العطرية.\nوتجد نفحات كل عطر وحجمه في صفحته، لتختار ما يناسبك.",
      "We choose perfumes, body mists, perfume oils and bakhoor, and sort them by scent family.\nEach product's page lists its notes and size, so you can choose what suits you.",
    ),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L("اسألنا عن أي عطر أو عائلة عطرية.", "Ask us about any scent or scent family."),
  },
  faq: {
    line: L("العائلات العطرية والأحجام والطلبات.", "Scent families, sizes and orders."),
    items: [
      { question: L("كيف أختار العائلة العطرية؟", "How do I choose a scent family?"), answer: L("ابدأ بالنفحات التي تحبها، وتجدها تحت كل عائلة في الصفحة الرئيسية.", "Start with the notes you like; each family lists them on the home page.") },
      { question: L("أين أجد نفحات كل عطر؟", "Where do I find a scent's notes?"), answer: L("في صفحة كل منتج.", "On each product's page.") },
      { question: L("هل تتوفر أحجام مختلفة؟", "Are there different sizes?"), answer: L("تظهر الأحجام المتاحة في صفحة كل منتج.", "The sizes on offer are shown on each product's page.") },
      { question: L("كم تكلفة التوصيل ومدته؟", "How much is delivery, and how long does it take?"), answer: L("تظهر تكلفة التوصيل ومدته عند إتمام الطلب.", "Delivery cost and time are shown at checkout.") },
      { question: L("هل يمكنني إرجاع منتج؟", "Can I return a product?"), answer: L("تجد شروط الاستبدال والاسترجاع في صفحة سياسات المتجر.", "The store's policy page sets out exchanges and returns.") },
    ],
  },
  custom: Object.fromEntries(FAMILIES.flatMap(({ name, notes }, i) => [[`family-${i + 1}-name`, name], [`family-${i + 1}-notes`, notes]])),
  photos: {
    hero: { wide: scene("hero-wide"), tall: scene("hero-tall") },
    story: scene("story"),
    banner: scene("banner"),
    about: scene("hero-wide"),
  },
};

type Bottle = [slug: string, category: string, ar: string, en: string, price: number, detailAr: string, detailEn: string];
/**
 * Newest first. The main grid shows the first four and the library grid the
 * next four, one each of oud, musk, floral and fresh each time; the warm
 * family comes last, so the category row (the 4th category) repeats none of
 * the two grids.
 */
const bottles: Bottle[] = [
  ["oud-eau-de-parfum", "oud", "عطر عود", "Oud eau de parfum", 1450, "عطر بنفحات العود والزعفران والورد.", "An eau de parfum with notes of oud, saffron and rose."],
  ["white-musk-oil", "musk", "زيت مسك أبيض", "White musk oil", 380, "زيت عطري بالمسك الأبيض في قارورة صغيرة بقطّارة.", "A white musk perfume oil in a small dropper bottle."],
  ["rose-eau-de-parfum", "floral", "عطر ورد", "Rose eau de parfum", 1250, "عطر بنفحات الورد والياسمين.", "An eau de parfum with notes of rose and jasmine."],
  ["citrus-eau-de-toilette", "fresh", "عطر حمضيات", "Citrus eau de toilette", 980, "عطر بنفحات البرغموت والليمون.", "An eau de toilette with notes of bergamot and lemon."],
  ["oud-oil", "oud", "دهن عود", "Oud oil", 950, "دهن عود في قارورة زجاجية صغيرة.", "Oud oil in a small glass bottle."],
  ["musk-body-mist", "musk", "معطّر جسم بالمسك", "Musk body mist", 290, "معطّر جسم بالمسك الأبيض والبودرة.", "A body mist with white musk and powder."],
  ["jasmine-body-mist", "floral", "معطّر جسم بالياسمين", "Jasmine body mist", 290, "معطّر جسم بنفحات الياسمين.", "A body mist with notes of jasmine."],
  ["bergamot-body-mist", "fresh", "معطّر جسم بالبرغموت", "Bergamot body mist", 270, "معطّر جسم بنفحات البرغموت والنعناع.", "A body mist with notes of bergamot and mint."],
  ["oud-bakhoor", "oud", "بخور عود", "Oud bakhoor", 420, "قطع بخور بالعود في علبة.", "Oud bakhoor pieces in a box."],
  ["musk-eau-de-parfum", "musk", "عطر مسك", "Musk eau de parfum", 1100, "عطر بنفحات المسك الأبيض والقطن.", "An eau de parfum with notes of white musk and cotton."],
  ["orange-blossom-oil", "floral", "زيت زهر البرتقال", "Orange blossom oil", 360, "زيت عطري بزهر البرتقال في قارورة صغيرة.", "An orange blossom perfume oil in a small bottle."],
  ["fresh-hair-mist", "fresh", "معطّر شعر منعش", "Fresh hair mist", 320, "معطّر للشعر بنفحات الليمون والنعناع.", "A hair mist with notes of lemon and mint."],
  ["vanilla-eau-de-parfum", "warm", "عطر فانيليا", "Vanilla eau de parfum", 1150, "عطر بنفحات الفانيليا والقرفة.", "An eau de parfum with notes of vanilla and cinnamon."],
  ["sandalwood-oil", "warm", "زيت خشب الصندل", "Sandalwood oil", 420, "زيت عطري بخشب الصندل في قارورة صغيرة.", "A sandalwood perfume oil in a small bottle."],
  ["vanilla-bakhoor", "warm", "بخور بالفانيليا والقرفة", "Vanilla and cinnamon bakhoor", 390, "قطع بخور بالفانيليا والقرفة في علبة.", "Vanilla and cinnamon bakhoor pieces in a box."],
];

const catalogue = demoStore({
  name: L("عنبر", "Anbar"),
  description: L("عطور وعود ومسك وبخور.", "Perfume, oud, musk and bakhoor."),
  categories: [
    ["oud", "عود وبخور", "Oud and bakhoor", scene("tile-1")],
    ["musk", "مسك", "Musk", scene("tile-2")],
    ["floral", "عطور زهرية", "Floral scents", scene("tile-3")],
    // Warm is 4th, so the category row (the 4th category) fills for a store with four categories; each keeps its tile.
    ["warm", "عطور دافئة", "Warm scents", scene("tile-5")],
    ["fresh", "عطور منعشة", "Fresh scents", scene("tile-4")],
  ],
  products: bottles.map(([slug, category, ar, en, price, detailAr, detailEn]): DemoProductRow => [
    slug, category, ar, en, photo(slug), price, { description: L(detailAr, detailEn), isFeatured: slug === bottles[0]![0] },
  ]),
});

/** No ratings: a template shows no invented figures. */
export const DEMO = { ...catalogue, products: catalogue.products.map((product) => ({ ...product, rating: null })) };
